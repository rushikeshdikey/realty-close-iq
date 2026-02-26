"""Bulk import router for leads"""

from fastapi import APIRouter, Depends, HTTPException, File, UploadFile, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import List
import uuid

from app.database import get_db
from app.dependencies import get_current_user
from app.models.agent import Agent
from app.models.lead import Lead
from app.models.builder import Builder
from app.models.project import Project
from app.schemas.bulk_import import (
    BulkLeadRow,
    BulkImportRequest,
    BulkImportResponse,
    ParsedRowPreview,
)
from app.utils.file_parser import (
    parse_file,
    normalize_headers,
    rows_to_dicts,
)
from pydantic import ValidationError

router = APIRouter()

MAX_IMPORT_SIZE = 10000
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("/parse")
async def parse_bulk_file(
    file: UploadFile = File(...),
    projectId: str | None = None,
    agentId: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """
    Parse CSV/Excel file and return preview of leads to import
    """
    try:
        # Validate file size
        contents = await file.read()
        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail=f"File size exceeds {MAX_FILE_SIZE // 1024 // 1024}MB limit",
            )

        # Parse file
        headers, rows = parse_file(contents, file.filename or "")
        
        # Normalize headers
        header_mapping = normalize_headers(headers)
        
        # Convert rows to dictionaries
        parsed_dicts = rows_to_dicts(headers, rows, header_mapping)
        
        if not parsed_dicts:
            raise HTTPException(
                status_code=400,
                detail="No valid leads found in file. Ensure CSV/Excel has 'name' and 'phone' columns.",
            )
        
        if len(parsed_dicts) > MAX_IMPORT_SIZE:
            raise HTTPException(
                status_code=400,
                detail=f"File contains {len(parsed_dicts)} leads but maximum is {MAX_IMPORT_SIZE}",
            )
        
        # Set defaults for projectId and agentId if provided
        for lead_dict in parsed_dicts:
            if projectId and not lead_dict.get('projectId'):
                lead_dict['projectId'] = projectId
            if agentId and not lead_dict.get('agentId'):
                lead_dict['agentId'] = agentId
        
        # Validate each row
        previews: List[ParsedRowPreview] = []
        for idx, lead_dict in enumerate(parsed_dicts):
            preview = ParsedRowPreview(rowIndex=idx)
            preview.data = lead_dict
            
            try:
                # Validate against schema
                BulkLeadRow(**lead_dict)
                preview.errors = None
            except ValidationError as e:
                errors = []
                for error in e.errors():
                    field = error['loc'][0] if error['loc'] else 'unknown'
                    msg = error['msg']
                    errors.append(f"{field}: {msg}")
                preview.errors = errors
            
            previews.append(preview)
        
        return {
            "total": len(previews),
            "valid": len([p for p in previews if p.errors is None]),
            "invalid": len([p for p in previews if p.errors is not None]),
            "previews": previews,
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Error parsing file: {str(e)}",
        )


@router.post("/import")
async def bulk_import_leads(
    request: BulkImportRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """
    Bulk import leads from parsed data
    """
    if not request.leads:
        raise HTTPException(
            status_code=400,
            detail="No leads provided for import",
        )

    success_count = 0
    failed_count = 0
    errors = []
    created_lead_ids = []

    # Verify user has permission to the builder
    builder_result = await db.execute(
        select(Builder).where(Builder.id == current_user.builderId)
    )
    builder = builder_result.scalar_one_or_none()
    if not builder:
        raise HTTPException(
            status_code=403,
            detail="Access denied",
        )

    # Verify projects if provided
    project_ids = set(lead.projectId for lead in request.leads if lead.projectId)
    if project_ids:
        projects_result = await db.execute(
            select(Project.id).where(
                Project.id.in_(project_ids),
                Project.builderId == current_user.builderId,
            )
        )
        valid_project_ids = set(row[0] for row in projects_result.all())
        
        for lead in request.leads:
            if lead.projectId and lead.projectId not in valid_project_ids:
                lead.projectId = None

    # Verify agents if provided
    agent_ids = set(lead.agentId for lead in request.leads if lead.agentId)
    if agent_ids:
        agents_result = await db.execute(
            select(Agent.id).where(
                Agent.id.in_(agent_ids),
                Agent.builderId == current_user.builderId,
            )
        )
        valid_agent_ids = set(row[0] for row in agents_result.all())
        
        for lead in request.leads:
            if lead.agentId and lead.agentId not in valid_agent_ids:
                lead.agentId = current_user.id  # Default to current user

    # Import leads
    for idx, lead_data in enumerate(request.leads):
        try:
            # Check for phone duplicates
            existing = await db.execute(
                select(Lead).where(
                    Lead.phone == lead_data.phone,
                    Lead.builderId == current_user.builderId,
                )
            )
            if existing.scalar_one_or_none():
                errors.append({
                    "rowIndex": idx,
                    "error": f"Lead with phone {lead_data.phone} already exists",
                })
                failed_count += 1
                continue

            # Create lead
            new_lead = Lead(
                id="cl" + uuid.uuid4().hex[:23],
                name=lead_data.name,
                phone=lead_data.phone,
                email=lead_data.email,
                source=lead_data.source,
                budget=lead_data.budget,
                configPref=lead_data.configPref,
                language=lead_data.language,
                notes=lead_data.notes,
                projectId=lead_data.projectId,
                agentId=lead_data.agentId or current_user.id,
                builderId=current_user.builderId,
            )
            
            db.add(new_lead)
            created_lead_ids.append(new_lead.id)
            success_count += 1

        except Exception as e:
            errors.append({
                "rowIndex": idx,
                "error": str(e),
            })
            failed_count += 1

    try:
        await db.commit()
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Database error during import: {str(e)}",
        )

    return BulkImportResponse(
        success=success_count,
        failed=failed_count,
        total=len(request.leads),
        errors=errors,
        createdLeadIds=created_lead_ids,
    )


@router.post("/validate")
async def validate_leads(
    request: BulkImportRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Agent = Depends(get_current_user),
):
    """
    Validate leads without importing (check for duplicates, etc)
    """
    duplicates = []
    phone_numbers = set()

    # Check against existing leads in DB
    existing_phones = await db.execute(
        select(Lead.phone).where(Lead.builderId == current_user.builderId)
    )
    existing_phone_set = set(row[0] for row in existing_phones.all())

    for idx, lead in enumerate(request.leads):
        if lead.phone in existing_phone_set or lead.phone in phone_numbers:
            duplicates.append({
                "rowIndex": idx,
                "phone": lead.phone,
                "reason": "Duplicate phone number",
            })
        phone_numbers.add(lead.phone)

    return {
        "totalLeads": len(request.leads),
        "duplicates": duplicates,
        "canImport": len(duplicates) == 0,
    }

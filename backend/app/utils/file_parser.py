"""File parsing utilities for CSV and Excel"""

import csv
import io
from typing import List, Tuple, Optional, Dict, Any
from openpyxl import load_workbook


def parse_csv_file(file_bytes: bytes) -> Tuple[List[str], List[List[Any]]]:
    """
    Parse CSV file and return headers and rows
    
    Args:
        file_bytes: Raw bytes of CSV file
        
    Returns:
        Tuple of (headers, rows)
    """
    try:
        # Try different encodings
        content = None
        for encoding in ['utf-8', 'utf-8-sig', 'latin-1', 'iso-8859-1']:
            try:
                content = file_bytes.decode(encoding)
                break
            except UnicodeDecodeError:
                continue
        
        if content is None:
            raise ValueError("Unable to decode CSV file with any supported encoding")
        
        reader = csv.reader(io.StringIO(content))
        rows = list(reader)
        
        if not rows:
            raise ValueError("CSV file is empty")
        
        # First row is headers
        headers = [h.strip() for h in rows[0]]
        data_rows = rows[1:]
        
        return headers, data_rows
        
    except Exception as e:
        raise ValueError(f"Error parsing CSV: {str(e)}")


def parse_excel_file(file_bytes: bytes) -> Tuple[List[str], List[List[Any]]]:
    """
    Parse Excel file and return headers and rows
    
    Args:
        file_bytes: Raw bytes of Excel file
        
    Returns:
        Tuple of (headers, rows)
    """
    try:
        # Load workbook from bytes
        workbook = load_workbook(io.BytesIO(file_bytes))
        worksheet = workbook.active
        
        if not worksheet:
            raise ValueError("No active worksheet in Excel file")
        
        # Get all rows
        all_rows = list(worksheet.iter_rows(values_only=True))
        
        if not all_rows:
            raise ValueError("Excel file has no data")
        
        # First row is headers
        headers = [str(h).strip() if h else "" for h in all_rows[0]]
        data_rows = all_rows[1:]
        
        # Convert to lists for consistency
        data_rows = [list(row) for row in data_rows]
        
        return headers, data_rows
        
    except ValueError:
        raise
    except Exception as e:
        raise ValueError(f"Error parsing Excel file: {str(e)}")


def parse_file(file_bytes: bytes, filename: str) -> Tuple[List[str], List[List[Any]]]:
    """
    Auto-detect file type and parse accordingly
    
    Args:
        file_bytes: Raw file bytes
        filename: Filename to determine type
        
    Returns:
        Tuple of (headers, rows)
    """
    filename_lower = filename.lower()
    
    if filename_lower.endswith('.csv'):
        return parse_csv_file(file_bytes)
    elif filename_lower.endswith(('.xlsx', '.xls')):
        return parse_excel_file(file_bytes)
    else:
        raise ValueError("Unsupported file format. Please use CSV or Excel (.xlsx)")


def normalize_headers(headers: List[str]) -> Dict[int, str]:
    """
    Normalize header names to match expected field names
    
    Returns mapping of column index to normalized field name
    """
    # Mapping of variations to canonical names
    FIELD_MAPPINGS = {
        'name': ['name', 'lead name', 'full name', 'contact name'],
        'phone': ['phone', 'phone number', 'mobile', 'tel', 'telephone'],
        'email': ['email', 'email address', 'e-mail'],
        'source': ['source', 'lead source', 'origin'],
        'budget': ['budget', 'budget amt', 'budget amount', 'price range'],
        'configPref': ['config', 'config pref', 'configuration preference', 'preference'],
        'language': ['language', 'lang', 'preferred language'],
        'notes': ['notes', 'remarks', 'comments', 'additional notes'],
        'projectId': ['project', 'project id', 'project name'],
        'agentId': ['agent', 'agent id', 'assigned agent'],
    }
    
    header_mapping = {}
    for idx, header in enumerate(headers):
        if not header:
            continue
            
        header_normalized = header.lower().strip()
        
        # Find matching canonical field
        for canonical_name, variations in FIELD_MAPPINGS.items():
            if header_normalized in variations:
                header_mapping[idx] = canonical_name
                break
    
    return header_mapping


def rows_to_dicts(headers: List[str], rows: List[List[Any]], header_mapping: Dict[int, str]) -> List[Dict[str, Any]]:
    """
    Convert rows to list of dictionaries using header mapping
    """
    result = []
    
    for row in rows:
        # Skip empty rows
        if not row or all(cell is None or str(cell).strip() == "" for cell in row):
            continue
        
        row_dict = {}
        for idx, value in enumerate(row):
            if idx in header_mapping:
                field_name = header_mapping[idx]
                # Handle None values and convert to string then strip
                if value is None:
                    value = None
                elif isinstance(value, (str, int, float)):
                    if isinstance(value, str):
                        value = value.strip()
                    # Don't include empty strings
                    if value == "":
                        value = None
                
                row_dict[field_name] = value
        
        # Only include if has at least name or phone
        if row_dict.get('name') or row_dict.get('phone'):
            result.append(row_dict)
    
    return result

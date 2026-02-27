import ssl

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import get_settings

settings = get_settings()

database_url = settings.DATABASE_URL
if database_url.startswith("postgresql://"):
    database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
elif database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql+asyncpg://", 1)

# Supabase PgBouncer requires:
#  - statement_cache_size=0 (PgBouncer doesn't support prepared statements)
#  - SSL for remote connections
#  - Small pool size (Supabase free tier allows ~20 direct connections)
connect_args: dict = {
    "statement_cache_size": 0,
    "prepared_statement_cache_size": 0,
    "timeout": 30,  # connection timeout in seconds
}

is_remote = "localhost" not in database_url and "127.0.0.1" not in database_url

# Enable SSL for non-localhost connections (Supabase, Render, etc.)
if is_remote:
    ssl_ctx = ssl.create_default_context()
    ssl_ctx.check_hostname = False
    ssl_ctx.verify_mode = ssl.CERT_NONE
    connect_args["ssl"] = ssl_ctx

engine = create_async_engine(
    database_url,
    echo=False,
    pool_size=5 if is_remote else 20,
    max_overflow=5 if is_remote else 10,
    pool_pre_ping=True,           # detect stale connections before use
    pool_recycle=300,              # recycle connections every 5 minutes
    pool_timeout=30,              # wait max 30s for a connection from pool
    connect_args=connect_args,
)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with async_session() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()

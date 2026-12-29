"""Optional server-side persistence. Normal demo runs need no database."""
import os

from dotenv import load_dotenv
from config import SUPABASE_URL_VAR, SUPABASE_KEY_VAR

load_dotenv()


def make_client():
    if os.getenv("BEATLE_PERSIST", "").lower() != "true":
        return None
    from supabase import create_client
    return create_client(os.environ[SUPABASE_URL_VAR], os.environ[SUPABASE_KEY_VAR])


supabase = make_client()

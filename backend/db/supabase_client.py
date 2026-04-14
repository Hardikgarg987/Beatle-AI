"""
Supabase client — initialized from environment variables.
"""

import os
from supabase import create_client, Client
from dotenv import load_dotenv
from config import SUPABASE_URL_VAR, SUPABASE_KEY_VAR

load_dotenv()

_url: str = os.getenv(SUPABASE_URL_VAR, "")
_key: str = os.getenv(SUPABASE_KEY_VAR, "")

supabase: Client = create_client(_url, _key)

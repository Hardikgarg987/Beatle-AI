import asyncio
import os
from pipeline.utils.api_clients import generate_stream
from dotenv import load_dotenv

load_dotenv()

async def test():
    try:
        async for chunk in generate_stream('proposer', 'hey', 'gemini'):
            print(chunk, end='', flush=True)
    except Exception as e:
        print(f"\nERROR Type: {type(e)}")
        print(f"ERROR: {e}")

if __name__ == "__main__":
    asyncio.run(test())

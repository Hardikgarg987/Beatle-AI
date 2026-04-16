import asyncio
import httpx

async def test_run():
    async with httpx.AsyncClient() as client:
        response = await client.post('http://localhost:8000/api/run', json={
            'prompt': 'hey',
            'agent_providers': {
                'intent': 'gemini',
                'proposer': 'gemini',
                'critic': 'gemini',
                'refiner': 'gemini',
                'judge': 'gemini'
            }
        })
        print("Run response:", response.json())
        session_id = response.json().get('session_id')
        
        # Test stream
        async with client.stream('GET', f'http://localhost:8000/api/stream/{session_id}') as stream_resp:
            async for chunk in stream_resp.aiter_text():
                print(chunk, end="")

if __name__ == "__main__":
    asyncio.run(test_run())

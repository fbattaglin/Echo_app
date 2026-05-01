import asyncio
from tts_core import EchoCore
from concurrent.futures import ThreadPoolExecutor

async def test():
    core = EchoCore()
    executor = ThreadPoolExecutor(max_workers=1)
    try:
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(executor, core.load_model)
    except Exception as e:
        print(f"Exception caught: {e}")

asyncio.run(test())

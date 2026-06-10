import os
import asyncio
import ujson
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from dotenv import load_dotenv

from utils import Imus, pyurg

root_env_path = Path(__file__).resolve().parent.parent / '.env'
load_dotenv(dotenv_path=root_env_path)

app = FastAPI()
app.mount("/js", StaticFiles(directory="js"), name="js")
app.mount("/css", StaticFiles(directory="css"), name="css")
app.mount("/pages", StaticFiles(directory="pages"), name="pages")
app.mount("/node_modules", StaticFiles(directory="node_modules"), name="node_modules")

LIDAR_PORT = os.getenv("LIDAR_PORT", "COM4")
IDS = ['#0','#1','#2','#3']
BAUD_STR = os.getenv("BAUD_RATE", "115200")
BAUD = int(BAUD_STR)

imus = Imus()

async def read_lidar(port, websocket):
    urg = pyurg.UrgDevice()

    try:
        await asyncio.sleep(0.5)
        if not urg.connect(port, BAUD):
            print("LiDAR device could not connect")
            return
        else:
            print("LiDAR connected")

        urg.laser_on()
        while True:
            data, timestamp = urg.capture()
            distances = []

            if timestamp != -1:
                distances = data[44:726]
                distances.reverse()
                await websocket.send_text(ujson.dumps({
                    "type": "lidar",
                    "points": distances
                }, ensure_ascii=False, escape_forward_slashes=False))
            
            await asyncio.sleep(0.1)
    except (WebSocketDisconnect, asyncio.CancelledError):
        print("LiDAR websocket shutting down...")
    except KeyboardInterrupt:
        print("Stopping...")
    finally:
        urg.laser_off()
        urg.close()

@app.get("/")
async def get():
    return HTMLResponse(open("./pages/index.html").read())

@app.get("/3d")
async def threed():
    return HTMLResponse(open("./pages/threed.html").read())

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    
    tasks = [
        asyncio.create_task(read_lidar(LIDAR_PORT, websocket))
    ]
    
    try:
        await asyncio.gather(*tasks)
    except Exception as e:
        print(f"Connection error: {e}")
    finally:
        for task in tasks:
            if not task.done():
                task.cancel()
        
        await asyncio.gather(*tasks, return_exceptions=True)
        print("All tasks cleaned up.")

@app.websocket("/lidar")
async def lidar_ws(websocket: WebSocket):
    await websocket.accept()

    try:
        await read_lidar(LIDAR_PORT, websocket)
    except Exception as e:
        print(f"Connection error: {e}")
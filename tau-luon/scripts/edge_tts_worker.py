"""Edge TTS worker cho Thrill Park.

Giọng neural miễn phí của Microsoft Edge (Read Aloud), qua gói edge-tts.
Node gửi mỗi dòng một việc JSON vào stdin:
  {"id": "1", "text": "...", "voice": "en-US-AriaNeural", "rate": "-6%", "pitch": "+0Hz", "out": "C:/.../abc.mp3"}
Worker ghi file mp3 rồi trả lời một dòng JSON ra stdout: {"id": "1", "ok": true} hoặc {"id": "1", "ok": false, "error": "..."}.
Dòng đầu tiên là {"ready": true, "version": "..."} khi đã nạp được edge-tts.
"""

import asyncio
import json
import os
import sys
import threading

CONCURRENCY = 3


def main():
    for stream in (sys.stdin, sys.stdout):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    lock = threading.Lock()

    def reply(message):
        with lock:
            sys.stdout.write(json.dumps(message, ensure_ascii=False) + "\n")
            sys.stdout.flush()

    try:
        import edge_tts
    except ImportError:
        reply({"fatal": "missing-edge-tts"})
        sys.exit(3)

    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    gate = asyncio.Semaphore(CONCURRENCY)

    async def synthesize(job):
        out = str(job["out"])
        part = out + ".part"
        error = None
        async with gate:
            for attempt in range(3):
                try:
                    speech = edge_tts.Communicate(
                        str(job["text"]),
                        str(job.get("voice") or "en-US-AriaNeural"),
                        rate=str(job.get("rate") or "+0%"),
                        pitch=str(job.get("pitch") or "+0Hz"),
                        volume=str(job.get("volume") or "+0%"),
                    )
                    await speech.save(part)
                    if os.path.getsize(part) < 512:
                        raise RuntimeError("audio rong")
                    os.replace(part, out)
                    reply({"id": job["id"], "ok": True})
                    return
                except Exception as exc:  # mạng chập chờn, Microsoft từ chối tạm thời...
                    error = f"{type(exc).__name__}: {exc}"
                    await asyncio.sleep(1.0 + attempt)
                finally:
                    if os.path.exists(part):
                        try:
                            os.remove(part)
                        except OSError:
                            pass
        reply({"id": job["id"], "ok": False, "error": error or "unknown"})

    def read_jobs():
        for line in sys.stdin:
            line = line.strip()
            if not line:
                continue
            try:
                job = json.loads(line)
            except ValueError:
                continue
            if "id" in job and "text" in job and "out" in job:
                asyncio.run_coroutine_threadsafe(synthesize(job), loop)
        # Node đóng stdin (server tắt) thì worker tự thoát.
        loop.call_soon_threadsafe(loop.stop)

    threading.Thread(target=read_jobs, daemon=True).start()
    reply({"ready": True, "version": getattr(edge_tts, "__version__", "?")})
    loop.run_forever()


if __name__ == "__main__":
    main()

FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir --require-hashes --only-binary=:all: -r requirements.txt && python -m pip check
COPY main.py config.py ./
COPY pipeline/ ./pipeline/
COPY db/ ./db/
EXPOSE 7860
USER 1000:1000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860", "--no-access-log", "--no-proxy-headers"]

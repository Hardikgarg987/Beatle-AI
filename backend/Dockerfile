# Use official Python 3.11 slim image
FROM python:3.11-slim

# Set the working directory
WORKDIR /app

# Copy only application dependencies and runtime code
COPY requirements.txt ./

# Install any needed packages specified in requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Hugging Face Spaces configures the app to run on port 7860
COPY main.py config.py ./
COPY pipeline/ ./pipeline/
COPY db/ ./db/
EXPOSE 7860

# Start the FastAPI server on port 7860
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860", "--no-access-log"]

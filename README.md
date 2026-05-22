# Python Chess Webapp

A simple local chess web app with human vs bot play.

## Setup

1. Create and activate a virtual environment:

```powershell
cd p:\work\chessgame
python -m venv venv
venv\Scripts\activate
```

2. Install dependencies:

```powershell
pip install -r requirements.txt
```

## Run

```powershell
python app.py
```

Open your browser to `http://127.0.0.1:5000`.

## How it works

- The browser renders a chessboard and sends moves to the Flask backend.
- The backend validates moves with `python-chess`.
- After each human move, the bot plays automatically.
- You can restart the game and choose to play as White or Black.

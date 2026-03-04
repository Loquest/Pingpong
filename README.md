# Ping Pong

A browser-based Pong game with AI opponent. Play with mouse on desktop or touch on mobile.

## How to Play

1. Open `index.html` in any modern browser
2. Click (or tap on mobile) to start
3. Move your mouse or finger to control the left paddle
4. First to 7 points wins

## Controls

- **Desktop:** Move mouse to control paddle, click to start/restart
- **Mobile:** Slide finger to control paddle, tap to start/restart

## Game Mechanics

- Ball speed increases with each paddle hit
- Hit the ball with the edge of your paddle for steeper angles
- The AI opponent predicts ball trajectory but has limited speed — use sharp angles to beat it

## Running Locally

Open `index.html` directly in your browser, or serve with:

```
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

(function() {
    // --- Constants ---
    var CANVAS_W = 800;
    var CANVAS_H = 500;

    var PADDLE_W = 12;
    var PADDLE_H = 80;
    var PADDLE_MARGIN = 20;

    var BALL_RADIUS = 10;
    var BALL_SPEED_INITIAL = 5;
    var BALL_SPEED_MAX = 9;
    var BALL_SPEED_INCREMENT = 0.3;

    var MAX_ANGLE = Math.PI / 4;
    var WINNING_SCORE = 7;

    var AI_SPEED = 4.5;
    var AI_RETURN_SPEED = 2;
    var AI_DEAD_ZONE = 8;
    var AI_OFFSET_RANGE = 30;
    var AI_OFFSET_INTERVAL = 500;

    var COUNTDOWN_DURATION = 1000;
    var SCORED_PAUSE = 800;

    var PLAYER_COLOR = '#4fc3f7';
    var AI_COLOR = '#ef5350';

    // --- Platform detection ---
    var isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    var tapOrClick = isMobile ? 'Tap' : 'Click';

    // --- DOM ---
    var canvas = document.getElementById('game-canvas');
    var ctx = canvas.getContext('2d');
    var scorePlayerEl = document.getElementById('score-player');
    var scoreAiEl = document.getElementById('score-ai');
    var messageEl = document.getElementById('message');
    var controlsEl = document.getElementById('controls');

    // --- High-DPI setup ---
    var dpr = window.devicePixelRatio || 1;
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    ctx.scale(dpr, dpr);

    // --- State ---
    var state = {
        phase: 'idle',  // idle | countdown | playing | scored | won
        ball: { x: 0, y: 0, vx: 0, vy: 0, speed: BALL_SPEED_INITIAL },
        playerPaddle: { y: 0 },
        aiPaddle: { y: 0 },
        score: { player: 0, ai: 0 },
        serveDirection: 1,
        countdown: { value: 3, timer: 0 },
        scoredTimer: 0,
        playerTargetY: CANVAS_H / 2,
        aiOffset: 0,
        aiOffsetTimer: 0,
        playerHitFlash: 0,
        aiHitFlash: 0
    };

    var lastTimestamp = 0;

    // --- Helper ---
    function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    }

    // --- Init state ---
    function resetBall(direction) {
        state.ball.x = CANVAS_W / 2;
        state.ball.y = CANVAS_H / 2;
        state.ball.speed = BALL_SPEED_INITIAL;
        var angle = (Math.random() - 0.5) * 0.5;
        state.ball.vx = state.ball.speed * Math.cos(angle) * direction;
        state.ball.vy = state.ball.speed * Math.sin(angle);
        state.serveDirection = direction;
    }

    function resetGame() {
        state.score.player = 0;
        state.score.ai = 0;
        state.playerPaddle.y = (CANVAS_H - PADDLE_H) / 2;
        state.aiPaddle.y = (CANVAS_H - PADDLE_H) / 2;
        state.playerTargetY = CANVAS_H / 2;
        state.aiOffset = 0;
        state.aiOffsetTimer = 0;
        state.playerHitFlash = 0;
        state.aiHitFlash = 0;
        resetBall(1);
        updateScoreboard();
    }

    function startCountdown() {
        state.phase = 'countdown';
        state.countdown.value = 3;
        state.countdown.timer = 0;
        AudioManager.ensureContext();
        AudioManager.tick();
    }

    function updateScoreboard() {
        scorePlayerEl.textContent = state.score.player;
        scoreAiEl.textContent = state.score.ai;
    }

    function popScore(el) {
        el.classList.add('pop');
        setTimeout(function() { el.classList.remove('pop'); }, 300);
    }

    function setMessage(text) {
        messageEl.textContent = text;
    }

    // --- Ball prediction for AI ---
    function predictBallY() {
        var bx = state.ball.x;
        var by = state.ball.y;
        var bvx = state.ball.vx;
        var bvy = state.ball.vy;
        var targetX = CANVAS_W - PADDLE_MARGIN - PADDLE_W;

        if (bvx <= 0) return CANVAS_H / 2;

        var steps = (targetX - bx) / bvx;
        var predictedY = by + bvy * steps;

        // Simulate wall bounces
        while (predictedY < 0 || predictedY > CANVAS_H) {
            if (predictedY < 0) {
                predictedY = -predictedY;
            } else if (predictedY > CANVAS_H) {
                predictedY = 2 * CANVAS_H - predictedY;
            }
        }

        return predictedY;
    }

    // --- Update AI ---
    function updateAI(dtFactor) {
        // Update random offset periodically
        state.aiOffsetTimer += dtFactor * 16.67;
        if (state.aiOffsetTimer >= AI_OFFSET_INTERVAL) {
            state.aiOffsetTimer = 0;
            state.aiOffset = (Math.random() - 0.5) * 2 * AI_OFFSET_RANGE;
        }

        if (state.ball.vx <= 0) {
            // Ball moving away — drift to center
            var center = (CANVAS_H - PADDLE_H) / 2;
            var diff = center - state.aiPaddle.y;
            if (Math.abs(diff) > AI_DEAD_ZONE) {
                state.aiPaddle.y += Math.sign(diff) * Math.min(AI_RETURN_SPEED, Math.abs(diff)) * dtFactor;
            }
            return;
        }

        var targetY = predictBallY() + state.aiOffset;
        var paddleCenter = state.aiPaddle.y + PADDLE_H / 2;
        var diff = targetY - paddleCenter;

        if (Math.abs(diff) > AI_DEAD_ZONE) {
            state.aiPaddle.y += Math.sign(diff) * Math.min(AI_SPEED, Math.abs(diff)) * dtFactor;
        }

        state.aiPaddle.y = clamp(state.aiPaddle.y, 0, CANVAS_H - PADDLE_H);
    }

    // --- Update ---
    function update(dt) {
        var dtFactor = dt / 16.67;

        // Player paddle follows mouse/touch
        state.playerPaddle.y = clamp(state.playerTargetY - PADDLE_H / 2, 0, CANVAS_H - PADDLE_H);

        // AI
        updateAI(dtFactor);

        // Decay hit flashes
        if (state.playerHitFlash > 0) state.playerHitFlash -= dt;
        if (state.aiHitFlash > 0) state.aiHitFlash -= dt;

        // Ball movement
        var ball = state.ball;
        ball.x += ball.vx * dtFactor;
        ball.y += ball.vy * dtFactor;

        // Wall collisions (top/bottom)
        if (ball.y - BALL_RADIUS < 0) {
            ball.y = BALL_RADIUS;
            ball.vy = -ball.vy;
            AudioManager.wallBounce();
        } else if (ball.y + BALL_RADIUS > CANVAS_H) {
            ball.y = CANVAS_H - BALL_RADIUS;
            ball.vy = -ball.vy;
            AudioManager.wallBounce();
        }

        // Player paddle collision (left)
        var pLeft = PADDLE_MARGIN;
        var pRight = PADDLE_MARGIN + PADDLE_W;
        var pTop = state.playerPaddle.y;
        var pBottom = state.playerPaddle.y + PADDLE_H;

        if (ball.vx < 0 &&
            ball.x - BALL_RADIUS <= pRight &&
            ball.x - BALL_RADIUS >= pLeft - ball.speed &&
            ball.y >= pTop &&
            ball.y <= pBottom) {

            var hitPos = (ball.y - (pTop + PADDLE_H / 2)) / (PADDLE_H / 2);
            hitPos = clamp(hitPos, -1, 1);
            var angle = hitPos * MAX_ANGLE;

            ball.speed = Math.min(ball.speed + BALL_SPEED_INCREMENT, BALL_SPEED_MAX);
            ball.vx = ball.speed * Math.cos(angle);
            ball.vy = ball.speed * Math.sin(angle);
            ball.x = pRight + BALL_RADIUS;

            state.playerHitFlash = 150;
            AudioManager.playerHit();
        }

        // AI paddle collision (right)
        var aLeft = CANVAS_W - PADDLE_MARGIN - PADDLE_W;
        var aRight = CANVAS_W - PADDLE_MARGIN;
        var aTop = state.aiPaddle.y;
        var aBottom = state.aiPaddle.y + PADDLE_H;

        if (ball.vx > 0 &&
            ball.x + BALL_RADIUS >= aLeft &&
            ball.x + BALL_RADIUS <= aRight + ball.speed &&
            ball.y >= aTop &&
            ball.y <= aBottom) {

            var hitPos = (ball.y - (aTop + PADDLE_H / 2)) / (PADDLE_H / 2);
            hitPos = clamp(hitPos, -1, 1);
            var angle = hitPos * MAX_ANGLE;

            ball.speed = Math.min(ball.speed + BALL_SPEED_INCREMENT, BALL_SPEED_MAX);
            ball.vx = -ball.speed * Math.cos(angle);
            ball.vy = ball.speed * Math.sin(angle);
            ball.x = aLeft - BALL_RADIUS;

            state.aiHitFlash = 150;
            AudioManager.aiHit();
        }

        // Scoring
        if (ball.x + BALL_RADIUS < 0) {
            // AI scores
            state.score.ai++;
            updateScoreboard();
            popScore(scoreAiEl);
            AudioManager.aiScore();
            if (state.score.ai >= WINNING_SCORE) {
                state.phase = 'won';
                setMessage('AI Wins! ' + tapOrClick + ' to play again');
                canvas.style.cursor = '';
                AudioManager.lose();
            } else {
                state.phase = 'scored';
                state.scoredTimer = 0;
                resetBall(-1);
            }
            return;
        }

        if (ball.x - BALL_RADIUS > CANVAS_W) {
            // Player scores
            state.score.player++;
            updateScoreboard();
            popScore(scorePlayerEl);
            AudioManager.playerScore();
            if (state.score.player >= WINNING_SCORE) {
                state.phase = 'won';
                setMessage('You Win! ' + tapOrClick + ' to play again');
                canvas.style.cursor = '';
                AudioManager.win();
            } else {
                state.phase = 'scored';
                state.scoredTimer = 0;
                resetBall(1);
            }
            return;
        }
    }

    // --- Draw ---
    function drawRoundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fill();
    }

    function draw(timestamp) {
        // Clear with trail effect during play, full clear otherwise
        if (state.phase === 'playing') {
            ctx.fillStyle = 'rgba(22, 33, 62, 0.85)';
        } else {
            ctx.fillStyle = '#16213e';
        }
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Center dashed line
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(CANVAS_W / 2, 0);
        ctx.lineTo(CANVAS_W / 2, CANVAS_H);
        ctx.stroke();
        ctx.restore();

        // Player paddle (blue)
        ctx.save();
        var playerGlow = state.playerHitFlash > 0 ? 20 : 10;
        ctx.shadowBlur = playerGlow;
        ctx.shadowColor = PLAYER_COLOR;
        ctx.fillStyle = PLAYER_COLOR;
        drawRoundRect(PADDLE_MARGIN, state.playerPaddle.y, PADDLE_W, PADDLE_H, 4);
        ctx.restore();

        // AI paddle (red)
        ctx.save();
        var aiGlow = state.aiHitFlash > 0 ? 20 : 10;
        ctx.shadowBlur = aiGlow;
        ctx.shadowColor = AI_COLOR;
        ctx.fillStyle = AI_COLOR;
        drawRoundRect(CANVAS_W - PADDLE_MARGIN - PADDLE_W, state.aiPaddle.y, PADDLE_W, PADDLE_H, 4);
        ctx.restore();

        // Ball
        ctx.save();
        var ballAlpha = 1;
        if (state.phase === 'idle') {
            ballAlpha = 0.5 + 0.5 * Math.sin(timestamp / 500);
        }
        ctx.globalAlpha = ballAlpha;
        ctx.shadowBlur = 12;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(state.ball.x, state.ball.y, BALL_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Countdown text
        if (state.phase === 'countdown') {
            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.font = 'bold 72px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            var text = state.countdown.value > 0 ? String(state.countdown.value) : 'GO!';
            ctx.fillText(text, CANVAS_W / 2, CANVAS_H / 2);
            ctx.restore();
        }

        // Idle start message on canvas
        if (state.phase === 'idle') {
            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.font = '24px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tapOrClick + ' to Start', CANVAS_W / 2, CANVAS_H / 2 + 60);
            ctx.restore();
        }
    }

    // --- Game loop ---
    function gameLoop(timestamp) {
        var dt = timestamp - lastTimestamp;
        if (dt > 33.33) dt = 33.33;
        lastTimestamp = timestamp;

        if (state.phase === 'playing') {
            update(dt);
        } else if (state.phase === 'countdown') {
            // Player paddle still follows input during countdown
            state.playerPaddle.y = clamp(state.playerTargetY - PADDLE_H / 2, 0, CANVAS_H - PADDLE_H);

            state.countdown.timer += dt;
            if (state.countdown.timer >= COUNTDOWN_DURATION) {
                state.countdown.timer = 0;
                state.countdown.value--;
                if (state.countdown.value > 0) {
                    AudioManager.tick();
                } else if (state.countdown.value === 0) {
                    AudioManager.go();
                } else {
                    // Countdown finished, start playing
                    state.phase = 'playing';
                    setMessage('');
                    canvas.style.cursor = 'none';
                }
            }
        } else if (state.phase === 'scored') {
            state.scoredTimer += dt;
            if (state.scoredTimer >= SCORED_PAUSE) {
                startCountdown();
            }
        }

        draw(timestamp);
        requestAnimationFrame(gameLoop);
    }

    // --- Input handling ---
    function getCanvasY(clientY) {
        var rect = canvas.getBoundingClientRect();
        var scaleY = CANVAS_H / rect.height;
        return (clientY - rect.top) * scaleY;
    }

    function handleTapOrClick() {
        AudioManager.ensureContext();
        if (state.phase === 'idle') {
            resetGame();
            startCountdown();
        } else if (state.phase === 'won') {
            resetGame();
            setMessage('');
            startCountdown();
        }
    }

    canvas.addEventListener('mousemove', function(e) {
        state.playerTargetY = getCanvasY(e.clientY);
    });

    canvas.addEventListener('click', function(e) {
        handleTapOrClick();
    });

    canvas.addEventListener('contextmenu', function(e) {
        e.preventDefault();
    });

    canvas.addEventListener('touchstart', function(e) {
        e.preventDefault();
        if (e.touches.length > 0) {
            state.playerTargetY = getCanvasY(e.touches[0].clientY);
        }
        handleTapOrClick();
    });

    canvas.addEventListener('touchmove', function(e) {
        e.preventDefault();
        if (e.touches.length > 0) {
            state.playerTargetY = getCanvasY(e.touches[0].clientY);
        }
    });

    // --- Init ---
    resetGame();
    controlsEl.textContent = isMobile ? 'Slide finger to control paddle' : 'Move mouse to control paddle';
    setMessage('');

    requestAnimationFrame(function(timestamp) {
        lastTimestamp = timestamp;
        gameLoop(timestamp);
    });
})();

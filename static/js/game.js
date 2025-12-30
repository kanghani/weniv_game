// Wrap in DOMContentLoaded to ensure elements exist
document.addEventListener('DOMContentLoaded', () => {
    // We need to re-fetch elements inside here or ensure they are global?
    // Consts defined at top level are fine if script is at bottom, 
    // but moving everything inside listener is safer.
    // However, for minimal diff, let's just run the init logic.
    console.log("Game Script Loaded");
});

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('currentScore');
const timeBar = document.getElementById('timeBar');
const charSelectScreen = document.getElementById('characterSelectScreen');
const startScreen = document.getElementById('startScreen');
const startBtn = document.getElementById('startBtn');
const btnLeft = document.getElementById('btnLeft');
const btnRight = document.getElementById('btnRight');
const API_URL = '/api/scores/';

// Game Constants
const SCREEN_WIDTH = canvas.width;
const SCREEN_HEIGHT = canvas.height;
const STEP_HEIGHT = 120;
const STEP_WIDTH = 150;
const GARY_SIZE = 80;
const MAX_TIME = 100; // seconds or ticks

let gameRunning = false;
let score = 0;
let timeLeft = MAX_TIME;
let timerInterval;

// Assets
const garyImg = new Image();
// garyImg.src will be set on selection
const stepImg = new Image();
stepImg.src = '/static/images/stone.jpg'; // Updated to compressed JPG

// Backgrounds
const bgImages = [
    new Image(), new Image(), new Image()
];
bgImages[0].src = '/static/images/background_1.jpg';
bgImages[1].src = '/static/images/background_2.jpg';
bgImages[2].src = '/static/images/background_3.jpg';

// Audio
const bgm = new Audio('/static/audio/bgm.mp3');
bgm.loop = true;
const jumpSfx = new Audio('/static/audio/jump.mp3');
const gameoverSfx = new Audio('/static/audio/gameover.mp3');

// Game State
let steps = [];
let garyPos = { x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT - 150, dir: 0 };

class Step {
    constructor(y, type) {
        this.y = y;
        this.type = type; // 0: center (start), -1: left, 1: right
        this.x = (SCREEN_WIDTH / 2) - (STEP_WIDTH / 2) + (this.type * 100);
        // Logic: Middle is center. -1 moves left, 1 moves right. 
        // Actually, let's simplify: 
        // Infinite stairs usually go zigzag. 
        // Let's say 0 is center. Next step is randomly Left or Right of the previous one? 
        // Or simpler: The PLAYER is at center. The NEXT step is either slightly Left or slightly Right?
        // Let's adopt a "Infinite Stair" logic: The player is always at "bottom". steps move DOWN.
        // We just need to track the "path".
    }
}

// Revised Logic for "Infinite Stairs" style
// We maintain a list of steps. 
// Player stays at a fixed Y position visually (or moves slightly up and back).
// Pressing correct Key -> World moves down (Score++).
// Pressing wrong Key -> Game Over.

let stepPath = []; // Array of directions: -1 (Left), 1 (Right). 0 for the base.

// Selection Hook
window.selectCharacter = function (charName) {
    console.log("Selected character:", charName);
    garyImg.src = '/static/images/' + charName;

    // Hide Selection, Show Start Screen
    // FIX: Bootstrap's d-flex has display:flex !important, so we need to remove the class
    charSelectScreen.classList.remove('d-flex');
    charSelectScreen.style.setProperty('display', 'none', 'important');
    startScreen.style.display = 'block';

    // Pre-load logic
    garyImg.onload = () => {
        if (stepPath.length === 0) {
            stepPath.push(0);
            garyPos.dir = 0;
        }
        draw();
    };

    setTimeout(draw, 100);
}

// Removed: document.querySelectorAll('.char-select-btn')... (Using inline onclick)

// Start Button Logic
startBtn.addEventListener('click', () => {
    startScreen.style.display = 'none';
    initGame();
});

window.resetToCharacterSelect = function () {
    gameRunning = false;
    clearInterval(timerInterval);
    bgm.pause();

    startScreen.style.display = 'none';
    charSelectScreen.classList.add('d-flex'); // Re-add d-flex when going back
    charSelectScreen.style.setProperty('display', 'flex', 'important');
}

function initGame() {
    score = 0;
    timeLeft = MAX_TIME;
    stepPath = [];

    // Initial Platform
    stepPath.push(0);
    // Generate initial future steps
    for (let i = 0; i < 10; i++) {
        addNextStep();
    }

    // Gary starts at the first step (index 0)
    // Visually, index 0 is at bottom.

    gameRunning = true;
    startScreen.style.display = 'none';
    scoreEl.innerText = `Steps: ${score}`;

    // Start Timer
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (!gameRunning) return;
        timeLeft -= 0.5; // Decay rate
        if (timeLeft <= 0) gameOver();
        updateUI();
    }, 100);

    // Play BGM
    bgm.currentTime = 0;
    bgm.play().catch(e => console.log("Audio play failed (interaction required):", e));

    draw();
}

function addNextStep() {
    const lastDir = stepPath[stepPath.length - 1];
    // Random next step: -1 or 1 relative to current? 
    // Or just absolute Left/Right? 
    // Let's make it simple: 0 is center. -1 is Left, 1 is Right.
    // The previous prompt said: "Randomly generated stair direction".
    // Usually it means: Previous Step -> Next Step is either LEFT (turn left) or RIGHT (turn right).
    // Let's denote 0 as Left-side-step, 1 as Right-side-step? 
    // No, better: The Character is climbing. The next step is "Left-Up" or "Right-Up".

    const nextDir = Math.random() < 0.5 ? -1 : 1;
    // BUT, if we just pick random, it might go off screen.
    // Let's constrain or just simulate "Relative" movement.
    // Simplified: Player inputs "Left" or "Right".
    // "Left" means "Move to the next step which is to the Left".
    // "Right" means "Move to the next step which is to the Right".
    // WAIT, most infinite stair games work like this:
    // The player presses 'Left' to go to the step on the Left-Up diagonal.
    // The player presses 'Right' to go to the step on the Right-Up diagonal.
    // So we just need to generate the sequence of "Turns".

    stepPath.push(nextDir);
}

function handleInput(inputDir) {
    if (!gameRunning) {
        initGame();
        return;
    }

    // Check next step direction
    // Current step is at index 0 (which we just left).
    // Target step is at index 1.
    const targetDir = stepPath[1];

    // Logic Issue: `stepPath` stores DIRECTIONS relative to previous? 
    // Let's redefine: `stepPath` is finding the relative direction from current step to next step.
    // stepPath[0] is meaningless (start). 
    // stepPath[1] is the direction to get to 2nd step. 
    // inputDir should match stepPath[1].

    // Actually, let's simplify more:
    // We just generate a "Required Input" for the next step.
    // -1 = Left Key, 1 = Right Key.

    if (inputDir === targetDir) {
        // Correct!
        score++;
        timeLeft = Math.min(timeLeft + 1, MAX_TIME); // Add time bonus
        stepPath.shift(); // Remove current step
        addNextStep(); // Add new step at end

        // Play Sound
        jumpSfx.currentTime = 0;
        jumpSfx.play().catch(() => { });
    } else {
        // Wrong!
        gameOver();
    }
    updateUI();
    draw();
}

function updateUI() {
    scoreEl.innerText = `Steps: ${score}`;
    timeBar.style.width = `${timeLeft}%`;
    if (timeLeft < 20) timeBar.classList.add('bg-danger');
    else timeBar.classList.remove('bg-danger');
}

function draw() {
    if (!gameRunning) return;

    ctx.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    // Draw Background
    let currentBg = bgImages[0];
    if (score > 100) currentBg = bgImages[2];
    else if (score > 50) currentBg = bgImages[1];

    if (currentBg.complete && currentBg.naturalHeight !== 0) {
        ctx.drawImage(currentBg, 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    } else {
        // Fallback Background Colors
        if (score > 100) ctx.fillStyle = '#1a237e'; // Deep Blue
        else if (score > 50) ctx.fillStyle = '#0288d1'; // Light Blue
        else ctx.fillStyle = '#87CEEB'; // Sky Blue
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    }

    // Draw Steps
    // We draw from bottom up. 
    // stepPath[0] is where Gary IS (visually bottom center). 
    // stepPath[1] is next.

    let currentX = SCREEN_WIDTH / 2;
    let currentY = SCREEN_HEIGHT - 120; // Player Y

    // Draw Gary
    drawGary(currentX, currentY - 50, stepPath[0]); // Draw somewhat centered

    // Draw Upcoming Steps being climbed?
    // Visualizing "Infinite Stairs" is tricky in 2D without Isometric.
    // Let's use a simplified "Stack" Approach. 
    // Current step (0) is at Bottom Center.
    // Next step (1) is Left-Up or Right-Up. 

    // Re-calculating positions for rendering.
    // We render step 0 at (Center, Bottom).
    // Loop through stepPath.

    // Render Steps
    // We need to trace coordinates for rendering

    let renderX = SCREEN_WIDTH / 2;
    let renderY = SCREEN_HEIGHT - 100;

    // Draw Base Step (Index 0 - where we stand)
    drawStep(renderX, renderY);

    for (let i = 1; i < 7; i++) { // Draw next 6 steps
        const dir = stepPath[i];
        if (dir === -1) { // Left-Up
            renderX -= 60;
        } else { // Right-Up
            renderX += 60;
        }
        renderY -= 70;
        drawStep(renderX, renderY);
    }

    // Draw Gary on the "Base Step" but animated?
    // For MVP, Gary is just always on the base step, facing the direction of next?
    // Or we keep Gary static and move the world.
    // Gary is always at (SCREEN_WIDTH / 2, SCREEN_HEIGHT - 170) roughly.
    // We animate a sprite flip maybe?

    // Override Gary Draw (Static Position, Dynamic Sprite)
    drawGary(SCREEN_WIDTH / 2, SCREEN_HEIGHT - 180, garyPos.dir);
}

function drawStep(x, y) {
    if (stepImg.complete && stepImg.naturalHeight !== 0) {
        ctx.drawImage(stepImg, x - 50, y, 100, 40);
    } else {
        ctx.fillStyle = '#888'; // Gray Box Fallback
        ctx.fillRect(x - 50, y, 100, 40);
        ctx.strokeStyle = '#555';
        ctx.strokeRect(x - 50, y, 100, 40);
    }
}

function drawGary(x, y, dir) {
    // If we want to flip Gary based on dir
    // Assuming Gary image faces default way.

    const width = 60;
    const height = 80;

    if (garyImg.complete && garyImg.naturalHeight !== 0) {
        ctx.drawImage(garyImg, x - width / 2, y, width, height);
    } else {
        ctx.fillStyle = '#4CAF50'; // Green Box Fallback (Gary is Green)
        ctx.fillRect(x - width / 2, y, width, height);
    }
}

function gameOver() {
    gameRunning = false;
    clearInterval(timerInterval);
    bgm.pause();
    gameoverSfx.play().catch(() => { });

    setTimeout(() => {
        const nickname = prompt(`Game Over! Score: ${score}\nEnter your nickname:`);
        if (nickname) {
            saveScore(nickname, score);
        } else {
            window.location.reload();
        }
    }, 100);
}

function saveScore(nickname, score) {
    fetch(API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ nickname: nickname, steps: score })
    })
        .then(res => res.json())
        .then(data => {
            alert('Score Saved!');
            window.location.reload();
        })
        .catch(err => {
            console.error(err);
            alert('Error saving score');
        });
}



// Keyboard Controls
window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft') {
        handleInput(-1); // Left
    } else if (e.code === 'ArrowRight') {
        handleInput(1); // Right
    }
});

// Mobile Controls
if (btnLeft && btnRight) {
    const handleLeft = (e) => {
        e.preventDefault();
        handleInput(-1);
    };
    const handleRight = (e) => {
        e.preventDefault();
        handleInput(1);
    };

    btnLeft.addEventListener('mousedown', handleLeft);
    btnLeft.addEventListener('touchstart', handleLeft, { passive: false });

    btnRight.addEventListener('mousedown', handleRight);
    btnRight.addEventListener('touchstart', handleRight, { passive: false });
}

// Start Hook
gameRunning = false;


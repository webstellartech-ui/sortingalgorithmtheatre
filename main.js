import { gsap } from "gsap";

// --- Config ---
const BAR_COUNT = 7;
const MAX_VAL = 99;
const GAP = 14;

// --- State ---
let array = []; // Items: { value, state, x: 0, y: 0 }
let isSorting = false;
let stopRequested = false;
let speed = 50;
let stats = { comparisons: 0, swaps: 0 };
let activeIndices = []; // [i, j] for drawing arrows
let actionState = null; // 'compare', 'swap', 'sorted'

// --- Elements ---
const canvas = document.getElementById("sort-canvas");
const ctx = canvas.getContext("2d");
const generateBtn = document.getElementById("generate-btn");
const playBtn = document.getElementById("play-btn");
const speedSlider = document.getElementById("speed-slider");
const statComparisons = document.getElementById("stat-comparisons");
const statSwaps = document.getElementById("stat-swaps");
const statStatus = document.getElementById("stat-status");

// Dropdown Elements
const dropdownWrapper = document.getElementById('algo-select-wrapper');
const dropdownTrigger = document.getElementById('algo-trigger');
const dropdownTriggerText = document.getElementById('algo-trigger-text');
const dropdownOptions = document.querySelectorAll('.custom-option');
let selectedAlgo = 'bubble'; // Default

// --- Colors ---
const COLORS = {
    bg: '#0f172a',
    boxBg: '#1e293b',
    boxBorder: '#334155',
    text: '#f8fafc',
    compare: '#fbbf24',
    swap: '#f43f5e',
    sorted: '#10b981',
    arrow: '#cbd5e1'
};

// --- Initialization ---
function init() {
    resizeCanvas();
    generateArray();

    window.addEventListener("resize", () => {
        resizeCanvas();
        drawArray();
    });

    generateBtn.addEventListener("click", () => {
        if (!isSorting) generateArray();
        else stopRequested = true;
    });

    playBtn.addEventListener("click", startSort);

    speedSlider.addEventListener("input", (e) => {
        speed = parseInt(e.target.value);
    });

    // Custom Dropdown Logic
    dropdownTrigger.addEventListener('click', () => {
        if (!isSorting) dropdownWrapper.classList.toggle('open');
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
        if (!dropdownWrapper.contains(e.target)) {
            dropdownWrapper.classList.remove('open');
        }
    });

    // Option Select
    dropdownOptions.forEach(option => {
        option.addEventListener('click', () => {
            if (isSorting) return;

            dropdownOptions.forEach(opt => opt.classList.remove('selected'));
            option.classList.add('selected');

            selectedAlgo = option.dataset.value;
            dropdownTriggerText.innerText = option.innerText;

            dropdownWrapper.classList.remove('open');
        });
    });

    // Render Loop for smooth animation
    gsap.ticker.add(drawArray);
}

function resizeCanvas() {
    const parent = canvas.parentElement;
    canvas.width = parent.clientWidth;
    canvas.height = parent.clientHeight;
}

function generateArray() {
    stopRequested = false;
    gsap.killTweensOf(array); // Kill any active animations

    array = [];
    for (let i = 0; i < BAR_COUNT; i++) {
        array.push({
            value: Math.floor(Math.random() * (MAX_VAL - 10)) + 10,
            state: "default",
            x: 0,
            y: 0
        });
    }

    stats.comparisons = 0;
    stats.swaps = 0;
    activeIndices = [];
    actionState = null;
    updateStats("Idle");

    // drawArray is called by ticker
}

/**
 * Main Render Function
 */
function drawArray() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Layout Logic
    const availWidth = canvas.width * 0.9;
    let boxSize = (availWidth - (BAR_COUNT - 1) * GAP) / BAR_COUNT;
    boxSize = Math.min(60, Math.max(30, boxSize));

    const totalStripWidth = BAR_COUNT * boxSize + (BAR_COUNT - 1) * GAP;
    const startX = (canvas.width - totalStripWidth) / 2;
    const startY = (canvas.height - boxSize) / 2;

    // Draw Arrows (Background Layer)
    // Only draw arrows if we are NOT in the middle of a big physical transition?
    // Actually, let's keep them unless explicitly hidden.
    if (activeIndices.length === 2) {
        drawArrow(activeIndices[0], activeIndices[1], startX, startY, boxSize);
    }

    // Draw Boxes
    array.forEach((item, index) => {
        // Current visual position = Grid Position + Offset
        const gridX = startX + index * (boxSize + GAP);
        const gridY = startY;

        const x = gridX + item.x;
        const y = gridY + item.y;

        // Choose Colors
        let stroke = COLORS.boxBorder;
        let fill = COLORS.boxBg;
        let text = COLORS.text;
        let shadow = false;

        if (item.state === 'compare') {
            stroke = COLORS.compare;
            fill = 'rgba(251, 191, 36, 0.1)';
            text = COLORS.compare;
        } else if (item.state === 'swap') {
            stroke = COLORS.swap;
            fill = 'rgba(244, 63, 94, 0.2)';
            text = COLORS.swap;
            shadow = true; // Highlight Moving items
        } else if (item.state === 'sorted') {
            stroke = COLORS.sorted;
            fill = 'rgba(16, 185, 129, 0.1)';
            text = COLORS.sorted;
        }

        // Draw Box
        ctx.lineWidth = 2;
        ctx.strokeStyle = stroke;
        ctx.fillStyle = fill;

        if (shadow) {
            ctx.shadowColor = stroke;
            ctx.shadowBlur = 15;
        } else {
            ctx.shadowBlur = 0;
        }

        ctx.beginPath();
        ctx.roundRect(x, y, boxSize, boxSize, 10);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0; // Reset

        // Draw Text
        ctx.fillStyle = text;
        ctx.font = `bold ${boxSize * 0.4}px "JetBrains Mono"`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.value, x + boxSize / 2, y + boxSize / 2);
    });
}

function drawArrow(i, j, startX, startY, boxSize) {
    if (i < 0 || j < 0 || i >= BAR_COUNT || j >= BAR_COUNT) return;

    const mn = Math.min(i, j);
    const mx = Math.max(i, j);

    const x1 = startX + mn * (boxSize + GAP) + boxSize / 2;
    const x2 = startX + mx * (boxSize + GAP) + boxSize / 2;
    const yBot = startY + boxSize + 15;

    ctx.beginPath();
    ctx.strokeStyle = actionState === 'swap' ? COLORS.swap : COLORS.compare;
    ctx.lineWidth = 3;

    const midX = (x1 + x2) / 2;
    const drop = 50;

    ctx.moveTo(x1, yBot);
    ctx.quadraticCurveTo(midX, yBot + drop, x2, yBot);
    ctx.stroke();

    ctx.fillStyle = ctx.strokeStyle;
    drawArrowHead(x1, yBot);
    drawArrowHead(x2, yBot);
}

function drawArrowHead(x, y) {
    ctx.beginPath();
    const size = 6;
    ctx.moveTo(x, y - size);
    ctx.lineTo(x - size, y + size);
    ctx.lineTo(x + size, y + size);
    ctx.fill();
}


// --- Animation System ---

// Helper to calculate duration based on speed slider (1-100)
function getDuration() {
    // Fast = 0.2s, Slow = 2.0s
    return gsap.utils.mapRange(1, 100, 2.0, 0.2, speed);
}

function getGridPos(index) {
    const availWidth = canvas.width * 0.9;
    let boxSize = (availWidth - (BAR_COUNT - 1) * GAP) / BAR_COUNT;
    boxSize = Math.min(60, Math.max(30, boxSize));
    const totalStripWidth = BAR_COUNT * boxSize + (BAR_COUNT - 1) * GAP;
    const startX = (canvas.width - totalStripWidth) / 2;
    return startX + index * (boxSize + GAP);
}

/**
 * Rich Swap Animation:
 * 1. Move UP (Y axis)
 * 2. Cross Over (X axis)
 * 3. Move DOWN (Y axis)
 */
function animateSwap(idx1, idx2) {
    if (stopRequested) return Promise.resolve();

    const item1 = array[idx1];
    const item2 = array[idx2];

    // Distance between them
    const dist = (idx2 - idx1) * (getGridPos(1) - getGridPos(0));

    const tl = gsap.timeline();
    const duration = getDuration();

    return new Promise(resolve => {
        // Phase 1: Lift up
        const liftHeight = -80; // px

        tl.to([item1, item2], {
            y: liftHeight,
            duration: duration * 0.3,
            ease: "power2.out"
        })
            // Phase 2: Swap X
            .to(item1, {
                x: dist, // Move right
                duration: duration * 0.4,
                ease: "power2.inOut"
            }, ">")
            .to(item2, {
                x: -dist, // Move left
                duration: duration * 0.4,
                ease: "power2.inOut"
            }, "<") // Run together
            // Phase 3: Drop down
            .to([item1, item2], {
                y: 0,
                duration: duration * 0.3,
                ease: "back.out(1.7)"
            })
            .eventCallback("onComplete", () => {
                // Swap data in real array
                // Note: Because we animated x offsets, item1 is visually at idx2's spot
                // We need to actually swap them in the array and RESET offsets to 0.

                // Swap values/references
                let temp = array[idx1];
                array[idx1] = array[idx2];
                array[idx2] = temp;

                // Reset offsets
                array[idx1].x = 0;
                array[idx1].y = 0;
                array[idx2].x = 0;
                array[idx2].y = 0;

                resolve();
            });
    });
}

/**
 * Simple Wait helper for comparison highlighting without movement
 */
function waitStep() {
    return new Promise(resolve => setTimeout(resolve, getDuration() * 500)); // Half of full swap time roughly?
}

// --- Controller ---

async function startSort() {
    if (isSorting) return;
    isSorting = true;
    stopRequested = false;
    controlsDisabled(true);

    // Reset
    array.forEach(item => {
        item.state = 'default';
        item.x = 0;
        item.y = 0;
    });
    stats.comparisons = 0;
    stats.swaps = 0;
    updateStats("Running");

    const algo = selectedAlgo;
    try {
        if (algo === 'bubble') await bubbleSort();
        else if (algo === 'insertion') await insertionSort();
        else if (algo === 'selection') await selectionSort();
        else if (algo === 'quick') await quickSortWrapper();
    } catch (e) { console.log("Interrupted"); }

    // Finish
    isSorting = false;
    controlsDisabled(false);
    activeIndices = [];

    if (stopRequested) {
        updateStats("Stopped");
        generateArray();
    } else {
        array.forEach(item => item.state = 'sorted');
        updateStats("Completed");
    }
}

function controlsDisabled(disabled) {
    playBtn.disabled = disabled;
    generateBtn.disabled = disabled;
    if (disabled) dropdownWrapper.classList.add('disabled');
    else dropdownWrapper.classList.remove('disabled');
}

function updateStats(status) {
    statComparisons.innerText = stats.comparisons;
    statSwaps.innerText = stats.swaps;
    if (status) statStatus.innerText = status;
}

// --- Algorithms ---

async function bubbleSort() {
    const n = array.length;
    for (let i = 0; i < n - 1; i++) {
        for (let j = 0; j < n - i - 1; j++) {
            if (stopRequested) return;

            // Compare
            array[j].state = 'compare';
            array[j + 1].state = 'compare';
            activeIndices = [j, j + 1];
            actionState = 'compare';
            await waitStep();

            stats.comparisons++;
            updateStats();

            if (array[j].value > array[j + 1].value) {
                // Swap
                array[j].state = 'swap';
                array[j + 1].state = 'swap';
                actionState = 'swap';

                stats.swaps++;
                updateStats();

                await animateSwap(j, j + 1);
            }

            array[j].state = 'default';
            array[j + 1].state = 'default';
            activeIndices = [];
        }
        array[n - 1 - i].state = 'sorted';
    }
    array[0].state = 'sorted';
}

async function insertionSort() {
    // Insertion sort usually shifts. 
    // Adapting generic Swap logic for "Shift" is complex, so we will use swaps (Bubbling insertion)
    // for visual simplicity or implement a specific "Slide" animation.
    // Let's use adjacent swaps (like bubble sort pushing down) because "hopping over" multiple is weird.

    const n = array.length;
    for (let i = 1; i < n; i++) {
        let j = i;
        array[j].state = 'swap'; // Key

        while (j > 0 && array[j - 1].value > array[j].value) {
            if (stopRequested) return;

            stats.comparisons++;
            stats.swaps++;
            updateStats();

            // Highlight
            array[j].state = 'swap';
            array[j - 1].state = 'compare';
            activeIndices = [j - 1, j];
            actionState = 'swap';

            await animateSwap(j - 1, j);

            // Function swaps data, so array[j-1] is now the small one, array[j] is the big one
            // We follow the small one (the key) which is now at j-1
            j--;

            array[j].state = 'swap'; // Keep key highlighted
            array[j + 1].state = 'default';
        }

        // Mark sorted region roughly
        for (let k = 0; k <= i; k++) array[k].state = 'sorted'; // Keep green
    }
}

async function selectionSort() {
    const n = array.length;
    for (let i = 0; i < n - 1; i++) {
        let minIdx = i;
        array[i].state = 'compare';

        for (let j = i + 1; j < n; j++) {
            if (stopRequested) return;

            stats.comparisons++;
            updateStats();

            array[j].state = 'compare';
            activeIndices = [minIdx, j];
            actionState = 'compare';
            await waitStep();

            if (array[j].value < array[minIdx].value) {
                if (minIdx !== i) array[minIdx].state = 'default';
                minIdx = j;
                array[minIdx].state = 'swap';
            } else {
                array[j].state = 'default';
            }
        }

        if (minIdx !== i) {
            stats.swaps++;
            updateStats();

            activeIndices = [i, minIdx];
            actionState = 'swap';
            array[i].state = 'swap';
            array[minIdx].state = 'swap';

            await animateSwap(i, minIdx);
        }

        array[i].state = 'sorted';
        if (minIdx !== i) array[minIdx].state = 'default';
        activeIndices = [];
    }
    array[n - 1].state = 'sorted';
}

async function quickSortWrapper() {
    await quickSort(0, array.length - 1);
}

async function quickSort(low, high) {
    if (low < high) {
        let pi = await partition(low, high);
        if (stopRequested) return;
        await quickSort(low, pi - 1);
        await quickSort(pi + 1, high);
    } else if (low === high) {
        array[low].state = 'sorted';
    }
}

async function partition(low, high) {
    let pivot = array[high].value;
    array[high].state = 'compare'; // Pivot

    let i = (low - 1);

    for (let j = low; j <= high - 1; j++) {
        if (stopRequested) return;

        activeIndices = [j, high];
        actionState = 'compare';
        array[j].state = 'compare';
        await waitStep();
        stats.comparisons++;
        updateStats();

        if (array[j].value < pivot) {
            i++;
            if (i !== j) {
                stats.swaps++;
                updateStats();

                activeIndices = [i, j];
                actionState = 'swap';
                array[i].state = 'swap';
                array[j].state = 'swap';

                await animateSwap(i, j);

                array[j].state = 'default';
            }
        } else {
            array[j].state = 'default';
        }
    }

    // Pivot swap
    if (i + 1 !== high) {
        stats.swaps++;
        activeIndices = [i + 1, high];
        actionState = 'swap';
        array[i + 1].state = 'swap';
        array[high].state = 'swap';

        await animateSwap(i + 1, high);
    }

    array[i + 1].state = 'sorted';
    activeIndices = [];
    return (i + 1);
}

init();

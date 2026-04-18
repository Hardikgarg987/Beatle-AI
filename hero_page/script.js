// Fluid Background Canvas Simulation
const canvas = document.getElementById('hero-canvas');
const ctx = canvas.getContext('2d');

let particlesArray = [];
let width, height;

function initCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
    
    // Create base particles
    particlesArray = [];
    const numberOfParticles = (width * height) / 15000;
    for (let i = 0; i < numberOfParticles; i++) {
        let size = (Math.random() * 3) + 1;
        let x = Math.random() * width;
        let y = Math.random() * height;
        let directionX = (Math.random() * 0.4) - 0.2;
        let directionY = (Math.random() * 0.4) - 0.2;
        let color = `rgba(255, 255, 255, ${Math.random() * 0.2})`;
        
        particlesArray.push(new Particle(x, y, directionX, directionY, size, color));
    }
}

class Particle {
    constructor(x, y, directionX, directionY, size, color) {
        this.x = x;
        this.y = y;
        this.directionX = directionX;
        this.directionY = directionY;
        this.size = size;
        this.color = color;
    }
    
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2, false);
        ctx.fillStyle = this.color;
        ctx.fill();
    }
    
    update() {
        if (this.x > width || this.x < 0) {
            this.directionX = -this.directionX;
        }
        if (this.y > height || this.y < 0) {
            this.directionY = -this.directionY;
        }
        
        this.x += this.directionX;
        this.y += this.directionY;
        this.draw();
    }
}

function animateCanvas() {
    requestAnimationFrame(animateCanvas);
    ctx.clearRect(0, 0, width, height);
    
    for (let i = 0; i < particlesArray.length; i++) {
        particlesArray[i].update();
    }
    connect();
}

function connect() {
    let opacityValue = 1;
    for (let a = 0; a < particlesArray.length; a++) {
        for (let b = a; b < particlesArray.length; b++) {
            let distance = ((particlesArray[a].x - particlesArray[b].x) * (particlesArray[a].x - particlesArray[b].x)) +
                           ((particlesArray[a].y - particlesArray[b].y) * (particlesArray[a].y - particlesArray[b].y));
            if (distance < (width / 7) * (height / 7)) {
                opacityValue = 1 - (distance / 20000);
                ctx.strokeStyle = `rgba(255,255,255,${opacityValue * 0.05})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(particlesArray[a].x, particlesArray[a].y);
                ctx.lineTo(particlesArray[b].x, particlesArray[b].y);
                ctx.stroke();
            }
        }
    }
}

window.addEventListener('resize', () => {
    initCanvas();
});

// Init Background
initCanvas();
animateCanvas();

// Custom Cursor logic
const cursor = document.querySelector('.glow-cursor');

document.addEventListener('mousemove', e => {
    cursor.style.left = e.clientX + 'px';
    cursor.style.top = e.clientY + 'px';
});

// Scroll Reveal Observer
const observerOptions = {
    threshold: 0.1,
    rootMargin: "0px 0px -50px 0px"
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            // observer.unobserve(entry.target); // Optional: if we want to reveal only once
        }
    });
}, observerOptions);

document.querySelectorAll('.reveal').forEach((el) => {
    observer.observe(el);
});

// Force hero reveal immediately
setTimeout(() => {
    document.querySelectorAll('.hero .reveal').forEach(el => {
        el.classList.add('visible');
    });
}, 100);

// Hero App Animation Sequence
(async function runHeroAnimation() {
    const sleep = (ms) => new Promise(f => setTimeout(f, ms));
    const models = ["gemini", "groq", "ollama"];
    
    // Elements
    const animPipeline = document.getElementById('anim-pipeline');
    const modelPills = animPipeline.querySelectorAll('.agent-node');
    const modelSpans = animPipeline.querySelectorAll('.model-name');
    const animTyping = document.getElementById('anim-typing');
    const animCursor = document.getElementById('anim-cursor');
    const animSplit = document.getElementById('anim-split');
    const animLogs = document.getElementById('anim-logs');
    const directLoader = document.getElementById('direct-loader');
    const refinedLoader = document.getElementById('refined-loader');
    const directLines = document.getElementById('direct-lines');
    const refinedLines = document.getElementById('refined-lines');
    const refinedToast = document.getElementById('refined-toast');
    const logsContainer = document.getElementById('logs-container');

    const promptText = "Build a secure login flow.";
    const streamLogs = [
        { agent: "Intent", text: "Extracting constraints..." },
        { agent: "Proposer", text: "Drafting initial response..." },
        { agent: "Critic", text: "Missing CSRF token." },
        { agent: "Refiner", text: "Patching vulnerability..." },
        { agent: "Judge", text: "Constraints met. Pass." }
    ];

    while (true) {
        // --- 1. Reset State ---
        animTyping.textContent = "";
        animCursor.classList.add('blinking');
        animSplit.classList.add('hidden');
        animLogs.classList.add('hidden');
        directLoader.classList.remove('hidden');
        refinedLoader.classList.remove('hidden');
        directLines.classList.add('hidden');
        refinedLines.classList.add('hidden');
        refinedToast.classList.add('hidden');
        logsContainer.innerHTML = "";
        modelPills.forEach(p => p.classList.remove('active'));

        await sleep(1000);

        // --- 2. Cycle Models (Dynamic Pipeline) ---
        let cycleInterval = setInterval(() => {
            modelSpans.forEach(span => {
                span.textContent = models[Math.floor(Math.random() * models.length)];
            });
        }, 100);

        await sleep(1000);
        clearInterval(cycleInterval);
        
        // Final Models assignment to show selection
        const finalModels = ["gemini", "ollama", "groq", "ollama", "gemini"];
        modelSpans.forEach((span, idx) => {
            span.textContent = finalModels[idx];
            modelPills[idx].classList.add('active');
        });

        await sleep(800);

        // --- 3. Typing Prompt ---
        animCursor.classList.remove('blinking');
        for (let i = 0; i < promptText.length; i++) {
            animTyping.textContent += promptText[i];
            await sleep(50 + Math.random() * 30);
        }
        animCursor.classList.add('blinking');

        await sleep(500);

        // --- 4. Processing State ---
        animSplit.classList.remove('hidden');
        await sleep(300);
        animLogs.classList.remove('hidden');

        // --- 5. Stream Logs ---
        for (let i = 0; i < streamLogs.length; i++) {
            await sleep(400 + Math.random() * 400); // 400ms - 800ms between logs
            const logHTML = `<div class="log-line">
                <span style="color: var(--text-primary); font-weight: bold;">[${streamLogs[i].agent}]</span> ${streamLogs[i].text}
            </div>`;
            logsContainer.insertAdjacentHTML('beforeend', logHTML);
            logsContainer.scrollTop = logsContainer.scrollHeight;

            // Highlight pills based on who is speaking
            modelPills.forEach(p => p.classList.remove('active'));
            if(i < modelPills.length) {
                modelPills[i].classList.add('active');
            }

            // After proposer, show direct answer lines
            if (streamLogs[i].agent === "Proposer") {
                directLoader.classList.add('hidden');
                directLines.classList.remove('hidden');
            }
        }

        await sleep(600);

        // --- 6. Final Outputs ---
        modelPills.forEach(p => p.classList.remove('active'));
        refinedLoader.classList.add('hidden');
        refinedLines.classList.remove('hidden');
        refinedToast.classList.remove('hidden');

        // Wait before resetting cycle
        await sleep(4000);
    }
})();

/**
 * POLY TETRIS
 * Grid: 21 Width x 12 Depth
 * Features: Tetrominoes, Pentominoes (1k+), Hexominoes (5k+)
 */

const COLS = 12;
const ROWS = 21;

const SHAPES = {
    tetrominoes: [
        [[1,1,1,1]], [[1,1],[1,1]], [[0,1,1],[1,1,0]], [[1,1,0],[0,1,1]],
        [[1,1,1],[0,1,0]], [[1,1,1],[1,0,0]], [[1,1,1],[0,0,1]]
    ],
    pentominoes: [
        [[1,1,1,1,1]], [[1,1,1,1],[1,0,0,0]], [[1,1,1,1],[0,1,0,0]],
        [[1,1,1],[1,1,0]], [[1,1,1],[1,0,1]], [[1,1,1],[0,1,1]],
        [[1,1,0],[0,1,1],[0,0,1]], [[0,1,1],[1,1,0],[0,1,0]],
        [[0,1,0],[1,1,1],[0,1,0]], [[1,0,0],[1,1,1],[0,0,1]],
        [[1,1,0],[0,1,0],[0,1,1]], [[1,1,1],[1,0,0],[1,0,0]]
    ],
    hexominoes: [
        [[1,1,1,1,1,1]], [[1,1,1,1,1],[1,0,0,0,0]], [[1,1,1,1,1],[0,1,0,0,0]],
        [[1,1,1,1,1],[0,0,1,0,0]], [[1,1,1,1],[1,1,0,0]], [[1,1,1,1],[1,0,1,0]],
        [[1,1,1,1],[1,0,0,1]], [[1,1,1,1],[0,1,1,0]], [[1,1,1],[1,1,1]],
        [[1,1,1,1],[1,1,0,0]], [[1,1,1],[1,1,1]], [[0,1,1,0],[1,1,1,1]]
    ]
};

class MainScene extends Phaser.Scene {
    constructor() {
        super('MainScene');
        this.board = [];
        this.activePiece = null;
        this.dropTimer = 0;
        this.score = 0;
        this.isHighlighting = false;
        this.highlightedLines = [];
        this.baseSpeed = 800;
        this.isGameOver = false;
        this.music = null;
    }

    preload() {
        // Assets from root folder
        this.load.image('mourning', 'sorrow-angel.png');
        this.load.audio('poly_theme', 'GhostCircuit.mp3');
    }

    create() {
        this.initBoard();
        this.spawnPiece();
        this.setupControls();
        this.setupAudio();
        
        if (window.ytGame) window.ytGame.gameReady();

        this.scale.on('resize', this.resize, this);
        this.resize();
    }

    initBoard() {
        this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
        this.score = 0;
        this.isGameOver = false;
        this.isHighlighting = false;
        this.highlightedLines = [];
        this.baseSpeed = 800;
    }

    setupAudio() {
        this.music = this.sound.add('poly_theme', { volume: 0.5, loop: true });
        
        // Start audio on first user interaction (Browser Requirement)
        this.input.once('pointerdown', () => { if (!this.music.isPlaying) this.music.play(); });
        this.input.keyboard.once('keydown', () => { if (!this.music.isPlaying) this.music.play(); });
    }

    setupControls() {
        this.input.keyboard.on('keydown-LEFT', () => this.move(-1, 0));
        this.input.keyboard.on('keydown-RIGHT', () => this.move(1, 0));
        this.input.keyboard.on('keydown-DOWN', () => this.move(0, 1));
        this.input.keyboard.on('keydown-UP', () => this.rotatePiece());
        
        this.input.keyboard.on('keydown-SPACE', () => {
            if (this.isGameOver) this.scene.restart();
            else this.move(0, 1);
        });

        this.input.keyboard.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
    }

    spawnPiece() {
        let pool = [...SHAPES.tetrominoes];
        if (this.score >= 1000) pool = pool.concat(SHAPES.pentominoes);
        if (this.score >= 5000) pool = pool.concat(SHAPES.hexominoes);

        const shape = pool[Phaser.Math.Between(0, pool.length - 1)];
        const count = shape.flat(2).filter(v => v === 1).length;
        
        this.activePiece = {
            matrix: shape,
            x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
            y: 0,
            color: count === 6 ? 0xff4444 : (count === 5 ? 0x44ff44 : 0x4444ff)
        };

        if (this.checkCollision(this.activePiece.x, this.activePiece.y, this.activePiece.matrix)) {
            this.gameOver();
        }
    }

    checkCollision(x, y, matrix) {
        for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
                if (matrix[r][c]) {
                    let nextX = x + c;
                    let nextY = y + r;
                    if (nextX < 0 || nextX >= COLS || nextY >= ROWS) return true;
                    if (nextY >= 0 && this.board[nextY][nextX]) return true;
                }
            }
        }
        return false;
    }

    move(dx, dy) {
        if (this.isGameOver || this.isHighlighting) return false;
        if (!this.checkCollision(this.activePiece.x + dx, this.activePiece.y + dy, this.activePiece.matrix)) {
            this.activePiece.x += dx;
            this.activePiece.y += dy;
            return true;
        }
        if (dy > 0) this.lockAndCheckLines();
        return false;
    }

    rotatePiece() {
        if (this.isGameOver || this.isHighlighting) return;
        const rotated = this.activePiece.matrix[0].map((_, i) => 
            this.activePiece.matrix.map(row => row[i]).reverse()
        );
        if (!this.checkCollision(this.activePiece.x, this.activePiece.y, rotated)) {
            this.activePiece.matrix = rotated;
        }
    }

    lockAndCheckLines() {
        this.activePiece.matrix.forEach((row, r) => {
            row.forEach((value, c) => {
                if (value) {
                    const boardY = this.activePiece.y + r;
                    if (boardY >= 0) this.board[boardY][this.activePiece.x + c] = this.activePiece.color;
                }
            });
        });

        this.highlightedLines = [];
        for (let r = 0; r < ROWS; r++) {
            if (this.board[r].every(cell => cell !== 0)) this.highlightedLines.push(r);
        }

        if (this.highlightedLines.length > 0) {
            this.isHighlighting = true;
            this.time.delayedCall(400, () => this.clearHighlightedLines());
        } else {
            this.spawnPiece();
        }
    }

    clearHighlightedLines() {
        const numLines = this.highlightedLines.length;
        this.score += 10 * Math.pow(numLines, 2);
        
        this.highlightedLines.sort((a,b) => a - b).forEach(idx => {
            this.board.splice(idx, 1);
            this.board.unshift(Array(COLS).fill(0));
        });

        this.highlightedLines = [];
        this.isHighlighting = false;
        this.spawnPiece();
    }

    gameOver() {
        this.isGameOver = true;
        if (this.music) this.music.setVolume(0.1);

        const highScore = parseInt(localStorage.getItem('poly_high_score')) || 0;
        const isNewRecord = this.score > highScore;
        if (isNewRecord) localStorage.setItem('poly_high_score', this.score);

        this.children.removeAll();
        const midX = this.scale.width / 2;
        const midY = this.scale.height / 2;

        if (this.textures.exists('mourning')) {
            const img = this.add.image(midX, midY - 80, 'mourning');
            img.setScale(Math.min(this.scale.width / img.width, 0.6));
        }

        let msg = isNewRecord ? "WOW, RECORD!" : "GAME OVER";
        this.add.text(midX, midY + 110, msg, {
            fontSize: '40px', fill: isNewRecord ? '#ffff00' : '#ff0000', fontFamily: 'Arial Black'
        }).setOrigin(0.5);

        this.add.text(midX, midY + 170, `Final Score: ${this.score}`, { fontSize: '24px', fill: '#fff' }).setOrigin(0.5);
        this.add.text(midX, midY + 230, 'Press SPACE to Restart', { fontSize: '18px', fill: '#aaa' }).setOrigin(0.5);
    }

    update(time, delta) {
        if (this.isGameOver || this.isHighlighting) return;

        const currentSpeed = Math.max(100, this.baseSpeed - Math.floor(this.score / 100) * 15);
        this.dropTimer += delta;
        if (this.dropTimer > currentSpeed) {
            this.move(0, 1);
            this.dropTimer = 0;
        }
        this.draw();
    }

    resize() {
        const width = this.scale.width;
        const height = this.scale.height;
        this.blockSize = Math.min(width / (COLS + 2), height / (ROWS + 4));
        this.offsetX = (width - (COLS * this.blockSize)) / 2;
        this.offsetY = (height - (ROWS * this.blockSize)) / 2;
    }

    draw() {
        this.children.removeAll();
        if (this.isGameOver) return;

        const graphics = this.add.graphics();
        this.add.text(20, 20, `POLY TETRIS | Score: ${this.score}`, { fontSize: '20px', fill: '#00ffcc', fontFamily: 'Arial Black' });

        graphics.lineStyle(2, 0x555555);
        graphics.strokeRect(this.offsetX, this.offsetY, COLS * this.blockSize, ROWS * this.blockSize);

        this.board.forEach((row, r) => {
            const h = this.highlightedLines.includes(r);
            row.forEach((cell, c) => {
                if (cell || h) {
                    graphics.fillStyle(h ? 0xffffff : cell, 1);
                    graphics.fillRect(this.offsetX + c * this.blockSize, this.offsetY + r * this.blockSize, this.blockSize - 1, this.blockSize - 1);
                }
            });
        });

        if (this.activePiece && !this.isHighlighting) {
            graphics.fillStyle(this.activePiece.color, 1);
            this.activePiece.matrix.forEach((row, r) => {
                row.forEach((value, c) => {
                    if (value) {
                        graphics.fillRect(
                            this.offsetX + (this.activePiece.x + c) * this.blockSize,
                            this.offsetY + (this.activePiece.y + r) * this.blockSize,
                            this.blockSize - 1, this.blockSize - 1
                        );
                    }
                });
            });
        }
    }
}

const config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: MainScene
};

new Phaser.Game(config);
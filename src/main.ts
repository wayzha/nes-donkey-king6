import { Renderer } from './engine/renderer';
import { Input } from './engine/input';
import { Sound } from './engine/sound';
import { GameState } from './engine/constants';
import { drawText } from './engine/font';
import { TitleScreen } from './screens/title';
import { GameLevel } from './game/game-level';

class Game {
  private renderer: Renderer;
  private input: Input;
  private sound: Sound;
  private state = GameState.TITLE;
  private titleScreen: TitleScreen;
  private gameLevel: GameLevel | null = null;
  private levelClearTimer = 0;

  constructor() {
    const canvas = document.getElementById('game') as HTMLCanvasElement;
    this.renderer = new Renderer(canvas);
    this.input = new Input();
    this.sound = new Sound();
    this.titleScreen = new TitleScreen();
  }

  start(): void {
    const loop = (): void => {
      this.input.update();
      this.update();
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private update(): void {
    switch (this.state) {
      case GameState.TITLE:
        this.titleScreen.update();
        if (this.input.start) {
          this.state = GameState.PLAYING;
          this.gameLevel = new GameLevel();
        }
        break;

      case GameState.PLAYING:
        if (this.gameLevel) {
          this.gameLevel.update(this.input, this.sound);
          if (this.gameLevel.isComplete) {
            this.state = GameState.LEVEL_CLEAR;
            this.levelClearTimer = 0;
          } else if (this.gameLevel.isDead) {
            if (this.gameLevel.isGameOver) {
              this.state = GameState.GAME_OVER;
            } else {
              this.gameLevel.reset();
            }
          }
        }
        break;

      case GameState.LEVEL_CLEAR:
        this.levelClearTimer++;
        if (this.levelClearTimer > 120 || this.input.start) {
          this.gameLevel = this.gameLevel!.nextLevel();
          this.state = GameState.PLAYING;
        }
        break;

      case GameState.GAME_OVER:
        if (this.input.start) {
          this.state = GameState.TITLE;
        }
        break;
    }
  }

  private render(): void {
    switch (this.state) {
      case GameState.TITLE:
        this.titleScreen.render(this.renderer);
        break;

      case GameState.PLAYING:
        this.gameLevel?.render(this.renderer);
        break;

      case GameState.LEVEL_CLEAR:
        this.renderer.clear('#000000');
        drawText(this.renderer.ctx, 'LEVEL CLEAR!', 60, 60, '#ffef10', 2);
        if (this.gameLevel) {
          drawText(this.renderer.ctx, `SCORE ${String(this.gameLevel.currentScore).padStart(6, '0')}`, 60, 90, '#ffffff');
          drawText(this.renderer.ctx, `NEXT LEVEL ${this.gameLevel.levelNumber + 1}`, 60, 110, '#6ba5ff');
        }
        break;

      case GameState.GAME_OVER:
        this.renderer.clear('#000000');
        drawText(this.renderer.ctx, 'GAME OVER', 72, 60, '#ff4a52', 2);
        if (this.gameLevel) {
          drawText(this.renderer.ctx, `FINAL SCORE ${String(this.gameLevel.currentScore).padStart(6, '0')}`, 40, 90, '#ffffff');
        }
        drawText(this.renderer.ctx, 'PRESS ENTER', 70, 120, '#6ba5ff');
        break;
    }
  }
}

const game = new Game();
game.start();

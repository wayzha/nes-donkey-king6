import { Renderer } from './engine/renderer';
import { Input } from './engine/input';
import { Sound } from './engine/sound';
import { GameState } from './engine/constants';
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
  private currentLevel = 1;
  private totalScore = 0;
  private lives = 3;

  constructor() {
    const canvas = document.getElementById('game') as HTMLCanvasElement;
    this.renderer = new Renderer(canvas);
    this.input = new Input();
    this.sound = new Sound();
    this.titleScreen = new TitleScreen();
  }

  private startLevel(): void {
    this.gameLevel = new GameLevel(this.currentLevel, this.totalScore, this.lives);
    this.state = GameState.PLAYING;
  }

  update(): void {
    this.input.update();

    switch (this.state) {
      case GameState.TITLE:
        this.titleScreen.render(this.renderer);
        if (this.input.isJustPressed(['Enter'])) {
          this.currentLevel = 1;
          this.totalScore = 0;
          this.lives = 3;
          this.startLevel();
        }
        break;

      case GameState.PLAYING:
        if (this.gameLevel) {
          this.gameLevel.update(this.input, this.sound);
          this.gameLevel.render(this.renderer);

          if (this.gameLevel.isComplete()) {
            this.totalScore = this.gameLevel.getScore();
            this.currentLevel++;
            if (this.currentLevel > 4) this.currentLevel = 1;
            this.startLevel();
          }

          if (this.gameLevel.isDead()) {
            this.lives = this.gameLevel.getLives();
            this.totalScore = this.gameLevel.getScore();
            if (this.lives <= 0) {
              this.state = GameState.GAME_OVER;
              this.levelClearTimer = 180;
            } else {
              this.startLevel();
            }
          }
        }
        break;

      case GameState.GAME_OVER:
        this.renderer.clear();
        this.renderer.flush();
        this.levelClearTimer--;
        if (this.levelClearTimer <= 0) {
          this.state = GameState.TITLE;
        }
        break;
    }
  }

  run(): void {
    const loop = () => {
      this.update();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

new Game().run();

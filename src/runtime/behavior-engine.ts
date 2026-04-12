export class BehaviorEngine {
  constructor(
    private readonly config: {
      linearSpeed: number;
      angularSpeed: number;
    }
  ) {}

  calculateTravelDuration(length: number): number {
    return length / this.config.linearSpeed;
  }

  calculateRotationDuration(radians: number): number {
    return Math.abs(radians) / this.config.angularSpeed;
  }

  interpolatePosition(
    start: { x: number; y: number },
    end: { x: number; y: number },
    progress: number
  ) {
    return {
      x: start.x + (end.x - start.x) * progress,
      y: start.y + (end.y - start.y) * progress
    };
  }
}

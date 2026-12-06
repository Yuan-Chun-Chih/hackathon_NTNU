const strideLength = .25;
const strideTime = 385;

export class CorridorWalk {
  progress = 0;
  target = 0;

  step() {
    if (this.target >= 1 || this.target - this.progress > strideLength) return;
    this.target += strideLength;
  }

  tick(delta, holdingKey) {
    if (holdingKey && this.progress === this.target) this.step();
    const previousStride = Math.floor(this.progress / strideLength);
    this.progress = Math.min(this.target, this.progress + delta * strideLength / strideTime);
    const stride = this.progress / strideLength;
    const completed = Math.floor(stride);
    const phase = stride - completed;
    const side = completed % 2 ? -1 : 1;
    const lift = Math.sin(phase * Math.PI);
    return {
      progress: this.progress,
      contact: completed > previousStride ? -side : 0,
      x: side * lift * 10,
      y: -lift * 9,
      roll: side * lift * .85,
      arm: side * lift * 19,
    };
  }
}

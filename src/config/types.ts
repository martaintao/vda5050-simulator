export interface ActionDurationConfig {
  lift: number;
  lower: number;
  wait: number;
  pick: number;
  drop: number;
}

export interface AgvConfig {
  manufacturer: string;
  serialNumber: string;
  version: string;
  linearSpeed: number;
  angularSpeed: number;
  initialPosition: {
    x: number;
    y: number;
    theta: number;
    mapId: string;
  };
  actionDurations: ActionDurationConfig;
}

import type { AgvConfig } from "../../config/types.js";

export function buildFactsheet(config: AgvConfig) {
  return {
    version: config.version,
    manufacturer: config.manufacturer,
    serialNumber: config.serialNumber,
    typeSpecification: {
      seriesName: "SimulatorSeries",
      agvKinematic: "DIFF",
      agvClass: "CARRIER",
      maxLoadMass: 1000,
      localizationTypes: ["NATURAL"],
      navigationTypes: ["AUTONOMOUS"]
    },
    physicalParameters: {
      speedMin: 0,
      speedMax: config.linearSpeed,
      accelerationMax: 1,
      decelerationMax: 1,
      heightMax: 1.8,
      width: 0.8,
      length: 1.2
    },
    protocolLimits: {
      maxStringLens: {},
      maxArrayLens: {
        "order.nodes": 256,
        "order.edges": 256
      },
      timing: {
        minOrderInterval: 0,
        minStateInterval: 0.1,
        defaultStateInterval: 1
      }
    },
    protocolFeatures: {
      optionalParameters: [],
      agvActions: []
    },
    agvGeometry: {
      wheelDefinitions: [],
      envelopes2d: []
    },
    loadSpecification: {
      loadPositions: []
    }
  };
}

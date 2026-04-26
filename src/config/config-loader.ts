import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import YAML from "yaml";
import { defaultConfig, defaultDbPath } from "./defaults.js";
import { configSchema, type GhRadarConfig, type LoadedConfig } from "./schema.js";

type CliConfigOptions = {
  db?: string;
  config?: string;
  verbose?: boolean;
  json?: boolean;
  since?: string;
};

function deepMerge<T>(base: T, override: unknown): T {
  if (!override || typeof override !== "object" || Array.isArray(override)) return base;
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(override)) {
    const current = result[key];
    result[key] =
      current && typeof current === "object" && !Array.isArray(current)
        ? deepMerge(current, value)
        : value;
  }
  return result as T;
}

function envConfig(): Partial<GhRadarConfig> {
  const env: Partial<GhRadarConfig> = {};
  if (process.env.GH_RADAR_REPO) env.repo = process.env.GH_RADAR_REPO;
  if (process.env.GH_RADAR_SINCE) env.sync = { ...defaultConfig.sync, since: process.env.GH_RADAR_SINCE };
  return env;
}

export function loadConfig(options: CliConfigOptions = {}): LoadedConfig {
  const configPath = options.config
    ? resolve(options.config)
    : existsSync(resolve(".gh-radar.yml"))
      ? resolve(".gh-radar.yml")
      : undefined;

  const fileConfig = configPath ? YAML.parse(readFileSync(configPath, "utf8")) : {};
  let config = deepMerge(defaultConfig, envConfig());
  config = deepMerge(config, fileConfig);
  if (options.since) config = deepMerge(config, { sync: { since: options.since } });
  const parsed = configSchema.parse(config);
  return {
    config: parsed,
    dbPath: resolve(options.db ?? process.env.GH_RADAR_DB ?? defaultDbPath()),
    verbose: Boolean(options.verbose),
    json: Boolean(options.json)
  };
}

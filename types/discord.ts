export interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface DiscordEmbed {
  title: string;
  description: string;
  color: number;
  thumbnail?: { url: string };
  fields?: DiscordEmbedField[];
  footer?: { text: string };
  timestamp?: string;
}

export const DISCORD_EMBED_COLORS = {
  GRAY: 0x808080,
  CYAN: 0x00ffff,
  ORANGE: 0xff6600,
  RED: 0xef4444,
  BLUE: 0x3b82f6,
  GREEN: 0x22c55e,
} as const;

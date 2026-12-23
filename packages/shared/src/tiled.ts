import { z } from 'zod';

/** Subconjunto do formato JSON do Tiled (.tmj) usado pelo jogo. Campos extras são ignorados. */

const propertySchema = z.object({ name: z.string(), value: z.unknown() });
const propertiesSchema = z.array(propertySchema).default([]);

const objectSchema = z.object({
  name: z.string().default(''),
  type: z.string().default(''),
  x: z.number(),
  y: z.number(),
  width: z.number().default(0),
  height: z.number().default(0),
  rotation: z.number().default(0),
  gid: z.number().int().optional(),
  properties: propertiesSchema,
});

const tileLayerSchema = z.object({
  type: z.literal('tilelayer'),
  name: z.string(),
  width: z.number().int(),
  height: z.number().int(),
  data: z.array(z.number().int()),
});

const objectLayerSchema = z.object({
  type: z.literal('objectgroup'),
  name: z.string(),
  objects: z.array(objectSchema),
});

const tileSchema = z.object({
  id: z.number().int(),
  type: z.string().default(''),
  image: z.string().optional(),
  imagewidth: z.number().optional(),
  imageheight: z.number().optional(),
  animation: z.array(z.object({ tileid: z.number().int(), duration: z.number() })).optional(),
  objectgroup: z.object({ objects: z.array(objectSchema) }).optional(),
  properties: propertiesSchema,
});

const tilesetSchema = z.object({
  firstgid: z.number().int(),
  name: z.string(),
  tilecount: z.number().int(),
  image: z.string().optional(),
  tiles: z.array(tileSchema).default([]),
});

export const tiledMapSchema = z.object({
  orientation: z.literal('orthogonal'),
  infinite: z.literal(false),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  tilewidth: z.literal(32),
  tileheight: z.literal(32),
  layers: z.array(z.discriminatedUnion('type', [tileLayerSchema, objectLayerSchema])),
  tilesets: z.array(tilesetSchema),
});

export type TiledMap = z.infer<typeof tiledMapSchema>;
export type TiledObject = z.infer<typeof objectSchema>;
export type TiledTile = z.infer<typeof tileSchema>;
export type TiledProperties = z.infer<typeof propertiesSchema>;

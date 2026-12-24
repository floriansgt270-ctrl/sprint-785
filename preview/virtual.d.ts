declare module "virtual:content" {
  const modules: import("zod").output<typeof import("../src/lib/content-schema").moduleSchema>[];
  export default modules;
}
declare module "virtual:images" {
  const images: Record<string, string>;
  export default images;
}

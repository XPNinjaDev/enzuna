/** Phones that belong to the developer and should stay out of growth numbers. */
const INTERNAL_TEST_MODELS = ['Pixel 10 Pro'] as const;

/**
 * Emulators and the developer's own phone are internal.
 * Play pre-launch reports show up as an emulator or an `sdk_gphone*` model.
 */
export function isInternalTestDevice(device: {
  isDevice: boolean;
  modelName: string | null | undefined;
}): boolean {
  if (!device.isDevice) return true;

  const model = device.modelName?.trim() ?? '';
  if (model.startsWith('sdk_gphone')) return true;
  return (INTERNAL_TEST_MODELS as readonly string[]).includes(model);
}

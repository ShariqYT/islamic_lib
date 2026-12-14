// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => mocks);
import { currentAndroidLocation, requestInitialLocationPermission } from './android-location';

beforeEach(() => { localStorage.clear(); mocks.invoke.mockReset(); });
it('asks for location once on launch without requesting unrelated permissions', async () => {
  mocks.invoke.mockResolvedValueOnce({ location: 'prompt' }).mockResolvedValueOnce({ location: 'denied' });
  await requestInitialLocationPermission();
  await requestInitialLocationPermission();
  expect(mocks.invoke).toHaveBeenCalledTimes(2);
  expect(mocks.invoke).toHaveBeenLastCalledWith('plugin:playback|request_permissions', { permissions: ['location'] });
});
it('opens Android settings after a prior denial', async () => {
  localStorage.setItem('islamiclib-location-permission-requested-v1', '1');
  mocks.invoke.mockResolvedValueOnce({ location: 'denied' }).mockResolvedValueOnce({});
  expect(await currentAndroidLocation()).toBeNull();
  expect(mocks.invoke).toHaveBeenLastCalledWith('plugin:playback|open_app_settings');
});
it('retrieves the native location after permission is granted', async () => {
  const position = { latitude: 25, longitude: 83, accuracy: 500 };
  mocks.invoke.mockResolvedValueOnce({ location: 'granted' }).mockResolvedValueOnce(position);
  expect(await currentAndroidLocation()).toEqual(position);
  expect(mocks.invoke).toHaveBeenLastCalledWith('plugin:playback|get_device_location');
});

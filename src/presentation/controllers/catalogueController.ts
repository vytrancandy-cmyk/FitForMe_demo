/** PRESENTATION — controller for UC-02 Browse Catalogue and UC-08 Manage Garment Catalogue. */
import type { Garment, Patch } from '../../shared/types';
import { apiClient } from '../api/apiClient';

export const fetchActiveGarments = () => apiClient.catalogue.fetchActiveGarments();

// Admin (UC-08)
export const saveGarment = (garment: Garment) => apiClient.admin.saveGarment(garment);
export const setGarmentActive = (id: string, active: boolean) => apiClient.admin.setGarmentActive(id, active);
export const savePatch = (patch: Patch) => apiClient.admin.savePatch(patch);
export const removePatch = (id: string) => apiClient.admin.removePatch(id);

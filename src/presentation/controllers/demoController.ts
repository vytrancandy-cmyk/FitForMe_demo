/** PRESENTATION — demo-only actions. */
import { apiClient } from '../api/apiClient';

export const resetDemoData = () => apiClient.demo.reset();

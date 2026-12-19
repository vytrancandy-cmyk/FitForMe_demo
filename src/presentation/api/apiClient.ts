/**
 * PRESENTATION — API client. The browser reaches the server only through this object.
 *
 * In production each call would be an HTTPS request to the server's API endpoints (NFR-15).
 * The demo runs the server code in the same tab, so the client calls the endpoints directly;
 * swapping this file for a fetch-based client would not change any view or controller.
 */
import { api } from '../../server/api/endpoints';

export const apiClient = api;

export type ApiClient = typeof apiClient;

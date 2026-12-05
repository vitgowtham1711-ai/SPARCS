import { APP_CONFIG } from '../constants/config';
import { ResidentSummary } from '../types';
import { apiClient, normalizeApiError } from './api';
import { getMockCurrentUser } from './auth';
import { INITIAL_MOCK_RESIDENTS_DIRECTORY } from './mockData';

let mockResidentsDirectory: ResidentSummary[] = [...INITIAL_MOCK_RESIDENTS_DIRECTORY];

export function getMockResidentsDirectory(propertyId?: string): ResidentSummary[] {
  if (!propertyId) return mockResidentsDirectory;
  return mockResidentsDirectory.filter((r) => r.propertyId === propertyId);
}

export function addMockResidentToDirectory(resident: ResidentSummary): void {
  const exists = mockResidentsDirectory.some((r) => r.id === resident.id);
  if (!exists) {
    mockResidentsDirectory = [resident, ...mockResidentsDirectory];
  }
}

export const residentService = {
  async searchResidents(query: string): Promise<ResidentSummary[]> {
    const q = query.trim();
    if (!q) return [];

    if (APP_CONFIG.useMockApi) {
      const currentUser = getMockCurrentUser();
      const lower = q.toLowerCase();
      return getMockResidentsDirectory(currentUser?.propertyId).filter(
        (r) =>
          r.fullName.toLowerCase().includes(lower) ||
          r.flatOrRoomNumber.toLowerCase().includes(lower) ||
          r.registrationId.toLowerCase().includes(lower) ||
          r.phoneMasked.toLowerCase().includes(lower)
      );
    }

    try {
      const response = await apiClient.get<ResidentSummary[]>(
        '/api/v1/guard/residents/search',
        { params: { q } }
      );
      return response.data;
    } catch (error) {
      throw normalizeApiError(error);
    }
  },
};

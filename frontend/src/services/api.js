/**
 * API Abstraction Layer
 *
 * All frontend components communicate exclusively with this module.
 * In prototype mode (default), calls resolve against LocalStorage services.
 * To connect AWS API Gateway + Lambda + DynamoDB + Cognito:
 *   1. Set VITE_USE_MOCK_API=false
 *   2. Set VITE_API_BASE_URL=https://<api-id>.execute-api.<region>.amazonaws.com/prod
 */

import {
  addRestrictionLocal,
  createExchangeLocal,
  generateAssignmentsLocal,
  getExchangeLocal,
  getMyAssignmentLocal,
  joinExchangeLocal,
  removeParticipantLocal,
  removeRestrictionLocal,
} from './exchangeService';
import {
  getWishlistCountsForExchange,
  getWishlistLocal,
  saveWishlistLocal,
} from './wishlistService';
import { getAuthToken } from './authService';

const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL || '',
  useMock: import.meta.env.VITE_USE_MOCK_API !== 'false',
};

function simulateLatency(ms = 260) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Common AWS request helper with correct error parsing.
 * Backend returns: { error: { code, message } }
 */
async function awsRequest(path, options = {}) {
  const token = await getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_CONFIG.baseUrl}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      data?.error?.message ||
      data?.message ||
      'API request failed.';
    const error = new Error(message);
    error.code = data?.error?.code || null;
    error.status = response.status;
    throw error;
  }

  return data;
}

// ======================
// Exchange APIs
// ======================

export async function createExchange(payload) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    return awsRequest('/exchanges', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
  await simulateLatency(320);
  return createExchangeLocal(payload);
}

export async function joinExchange(payload) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    return awsRequest('/exchanges/join', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
  await simulateLatency(280);
  return joinExchangeLocal(payload);
}

/**
 * Get exchange details by exchangeId (not joinCode)
 */
export async function getExchange(exchangeId) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    return awsRequest(`/exchanges/${encodeURIComponent(exchangeId)}`);
  }
  await simulateLatency(180);
  const exchange = getExchangeLocal(exchangeId);
  if (!exchange) {
    throw new Error(`Exchange "${exchangeId}" could not be found.`);
  }
  const wishlistCounts = getWishlistCountsForExchange(exchange.code || exchangeId);
  return {
    ...exchange,
    wishlistCounts,
  };
}

// ======================
// Wishlist APIs
// ======================

/**
 * Backend expects: POST /wishlist  { exchangeId, gifts }
 */
export async function saveWishlist(exchangeId, gifts) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    return awsRequest('/wishlist', {
      method: 'POST',
      body: JSON.stringify({
        exchangeId,
        gifts,
      }),
    });
  }
  await simulateLatency(220);
  // Mock still uses old signature for localStorage
  return saveWishlistLocal(exchangeId, null, gifts);
}

export async function getWishlist(exchangeId, participantId) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    // Backend currently doesn't have a dedicated GET wishlist route in the handler.
    // If needed later, we can add it. For now fallback to mock or extend backend.
    throw new Error('GET wishlist is not yet implemented on the backend.');
  }
  await simulateLatency(160);
  return getWishlistLocal(exchangeId, participantId);
}

// ======================
// Restrictions APIs
// ======================

/**
 * Backend expects: POST /restrictions  { exchangeId, forbiddenRecipientId }
 */
export async function addRestriction(exchangeId, forbiddenRecipientId) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    return awsRequest('/restrictions', {
      method: 'POST',
      body: JSON.stringify({
        exchangeId,
        forbiddenRecipientId,
      }),
    });
  }
  await simulateLatency(200);
  return addRestrictionLocal(exchangeId, { forbiddenRecipientId });
}

/**
 * Backend currently has no DELETE /restrictions route.
 * Keeping mock support. Real API will need backend support later.
 */
export async function removeRestriction(exchangeId, restrictionId) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    throw new Error('Remove restriction is not yet implemented on the backend.');
  }
  await simulateLatency(180);
  return removeRestrictionLocal(exchangeId, restrictionId);
}

// ======================
// Draw / Matching APIs
// ======================

/**
 * Backend expects: POST /draw  { exchangeId }
 */
export async function generateAssignments(exchangeId) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    return awsRequest('/draw', {
      method: 'POST',
      body: JSON.stringify({ exchangeId }),
    });
  }
  await simulateLatency(420);
  return generateAssignmentsLocal(exchangeId);
}

/**
 * Backend expects: GET /my-assignment?exchangeId=...
 */
export async function getMyAssignment(exchangeId) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    return awsRequest(
      `/my-assignment?exchangeId=${encodeURIComponent(exchangeId)}`
    );
  }
  await simulateLatency(300);
  const assignment = getMyAssignmentLocal(exchangeId);
  if (!assignment?.ready) {
    return assignment;
  }
  const recipientWishlist = getWishlistLocal(
    exchangeId,
    assignment.recipient?.id
  );
  return {
    ...assignment,
    wishlist: recipientWishlist,
  };
}

// ======================
// Dropout / Remove Participant
// ======================

/**
 * Backend expects: POST /dropout  { exchangeId, participantId }
 */
export async function removeParticipant(exchangeId, participantId) {
  if (!API_CONFIG.useMock && API_CONFIG.baseUrl) {
    return awsRequest('/dropout', {
      method: 'POST',
      body: JSON.stringify({
        exchangeId,
        participantId,
      }),
    });
  }
  await simulateLatency(240);
  return removeParticipantLocal(exchangeId, participantId);
}

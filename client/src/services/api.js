export async function apiCall(endpoint, method = 'GET', body = null) {
  try {
    const options = {
      method,
      headers: {},
      credentials: 'include'
    };

    if (body instanceof FormData) {
      options.body = body;
    } else if (body !== null && body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    const res = await fetch(endpoint, options);
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : {};

    if (!res.ok) {
      const errorPayload = {
        ...data,
        success: false,
        status: res.status,
        error: data.error || data.message || `Request failed (${res.status})`
      };
      if (data && data.premiumRequired && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('prepsmart:premium-required', { detail: errorPayload }));
      }
      return errorPayload;
    }

    return data;
  } catch (err) {
    return {
      success: false,
      error: 'Unable to reach server. Please check your connection and try again.'
    };
  }
}

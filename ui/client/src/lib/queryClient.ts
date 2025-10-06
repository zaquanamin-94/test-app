import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorObj: any = { status: res.status };
    try {
      const data = await res.json();
      errorObj = { ...errorObj, ...data };
    } catch {
      errorObj.detail = res.statusText;
    }
    throw errorObj;
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
  isBlob: boolean = false
): Promise<any> {
  const headers: Record<string, string> = {};
  let body: any = undefined;

  const token = localStorage.getItem("token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  if (data) {
    if (data instanceof FormData) {
      // Don't set Content-Type for FormData - browser will set it with boundary
      body = data;
    } else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(data);
    }
  }

  const res = await fetch(url, {
    method,
    headers,
    body,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  if (res.status === 204) {
    return null;
  }
  if (isBlob) {
    const blob = await res.blob();
    const contentDisposition = res.headers.get('Content-Disposition');
    return { blob, contentDisposition };
  }
  return res.json();
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const token = localStorage.getItem("token");
    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
      headers,
    });

    if (res.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
      if (unauthorizedBehavior === "returnNull") {
        return null;
      }
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});

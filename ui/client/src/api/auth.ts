import { apiRequest } from "@/lib/queryClient";

const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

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

export const login = async (username: string, password: string) => {
  const details: { [key: string]: string } = {
    username,
    password,
  };
  const formBody = Object.keys(details)
    .map(
      (key) =>
        encodeURIComponent(key) + "=" + encodeURIComponent(details[key])
    )
    .join("&");

  const res = await fetch(`${API_PREFIX}/auth/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8'
    },
    body: formBody
  });

  await throwIfResNotOk(res);
  return res.json();
}

export const me = () => {
  return apiRequest("GET", `${API_PREFIX}/auth/me`);
} 
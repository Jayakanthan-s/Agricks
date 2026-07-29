import axios from "axios";

export const API_ORIGIN = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_BASE_URL = `${API_ORIGIN}/api`;

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Automatically inject JWT token and active project ID into requests if they exist
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("agricks_token");
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const projectId = localStorage.getItem("agricks_project_id");
  if (projectId && config.headers) {
    config.headers["x-project-id"] = projectId;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

import { createListenerMiddleware, isAnyOf } from "@reduxjs/toolkit";
import { adminLogin, login, logout, register, unauthorized } from "./authSlice";
import { tokenStorage } from "./tokenStorage";

export const authListener = createListenerMiddleware();

authListener.startListening({
  matcher: isAnyOf(login.fulfilled, adminLogin.fulfilled, register.fulfilled),
  effect: (action) => tokenStorage.set(action.payload.token),
});

authListener.startListening({
  matcher: isAnyOf(logout.fulfilled, unauthorized),
  effect: () => tokenStorage.clear(),
});

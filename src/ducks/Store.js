import { configureStore } from '@reduxjs/toolkit';
import userReducer from './reducer/userReducer';

export function createAppStore(preloadedState) {
    return configureStore({
        reducer: { userReducer },
        preloadedState
    })
}

export default createAppStore()

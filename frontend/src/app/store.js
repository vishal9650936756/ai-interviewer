import {configureStore} from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice';
import sessionReducer from '../features/sessions/sessionSlice';
import resumeReducer from '../features/resume/resumeSlice';

const store=configureStore({
    reducer: {
        auth: authReducer,
        sessions: sessionReducer,
        resume: resumeReducer,
    },
    devTools:true,
});

export default store
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import axios from 'axios'

const API_URL = `${import.meta.env.VITE_API_URL}/resume`;

const request = (method, path = '', data) => async (thunkAPI) => {
    try {
        const token = thunkAPI.getState().auth.user?.token;
        const response = await axios({ method, url: API_URL + path, data, headers: { Authorization: `Bearer ${token}` } });
        return response.data;
    } catch (error) {
        return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
}

export const getAnalyses = createAsyncThunk('resume/getAll', (_, thunkAPI) => request('get')(thunkAPI));
export const analyzeResume = createAsyncThunk('resume/analyze', (formData, thunkAPI) => request('post', '', formData)(thunkAPI));
export const deleteAnalysis = createAsyncThunk('resume/delete', (id, thunkAPI) => request('delete', `/${id}`)(thunkAPI));

const resumeSlice = createSlice({
    name: 'resume',
    initialState: { analyses: [], current: null, isAnalyzing: false },
    reducers: {
        showAnalysis: (state, action) => { state.current = action.payload; }
    },
    extraReducers: (builder) => {
        builder
            .addCase(getAnalyses.fulfilled, (state, action) => { state.analyses = action.payload; })
            .addCase(analyzeResume.pending, (state) => { state.isAnalyzing = true; state.current = null; })
            .addCase(analyzeResume.fulfilled, (state, action) => {
                state.isAnalyzing = false;
                state.current = action.payload;
                state.analyses.unshift(action.payload);
            })
            .addCase(analyzeResume.rejected, (state) => { state.isAnalyzing = false; })
            .addCase(deleteAnalysis.fulfilled, (state, action) => {
                state.analyses = state.analyses.filter((a) => a._id !== action.payload.id);
                if (state.current?._id === action.payload.id) state.current = null;
            })
            // Clear results on logout so the next user never sees them.
            .addCase('auth/logout/fulfilled', (state) => { state.analyses = []; state.current = null; });
    }
});

export const { showAnalysis } = resumeSlice.actions;
export default resumeSlice.reducer;

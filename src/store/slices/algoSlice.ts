import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { CompressionAlgorithmsService } from '../../api/client';
import { MOCK_ALGORITHMS } from '../../mocks/algorithms.mock';
import { Algorithm, CatalogResponse } from '../../types/algorithm';
import type { RootState } from '../index';

const IS_PAGES_MOCK = import.meta.env.VITE_FORCE_MOCK === 'true';

interface AlgoState {
  items: Algorithm[];
  feedItem: Algorithm | null;
  total: number;
  queryMs: number | null;
  catalogRequestId: string | null;
  catalogRequestKey: string | null;
  feedRequestId: string | null;
  loading: boolean;
  error: string | null;
}

const initialState: AlgoState = {
  items: [],
  feedItem: null,
  total: 0,
  queryMs: null,
  catalogRequestId: null,
  catalogRequestKey: null,
  feedRequestId: null,
  loading: false,
  error: null,
};

export const PAGE_SIZE = 12;
type CatalogArgs = { minRatio: number; page: number };
const catalogKey = (args: CatalogArgs) => `${args.minRatio}:${args.page}`;

export const fetchAlgorithmsThunk = createAsyncThunk(
  'algorithms/fetchAll',
  async ({ minRatio, page }: CatalogArgs, { rejectWithValue }) => {
    if (IS_PAGES_MOCK) {
      const filtered = MOCK_ALGORITHMS.filter(a => Number(a.compression_ratio) >= minRatio)
        .sort((a,b) => Number(a.compression_ratio) - Number(b.compression_ratio) || a.algorithm_id - b.algorithm_id);
      return { items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: filtered.length, page, limit: PAGE_SIZE, query_ms: null } as CatalogResponse;
    }
    try {
      const data = await CompressionAlgorithmsService.compressionAlgorithmsControllerGetCatalog(minRatio, page, PAGE_SIZE);
      if (!data || !Array.isArray(data.items) || !Number.isInteger(data.total)) throw new Error('Backend должен возвращать items и total');
      return data as CatalogResponse;
    } catch (err: any) {
      return rejectWithValue(err?.body?.message || err?.message || 'Ошибка загрузки каталога');
    }
  },
  {
    // React.StrictMode mounts effects twice in development. Avoid duplicate guest sessions.
    condition: (args, { getState }) => (getState() as RootState).algorithms.catalogRequestKey !== catalogKey(args),
  }
);

export const fetchFeedThunk = createAsyncThunk(
  'algorithms/fetchFeed',
  async ({ id, next }: { id?: number; next?: boolean }, { rejectWithValue }) => {
    if (IS_PAGES_MOCK) {
      if (!MOCK_ALGORITHMS.length) return null;
      const index = MOCK_ALGORITHMS.findIndex(a => a.algorithm_id === id);
      return MOCK_ALGORITHMS[index < 0 ? 0 : next ? (index + 1) % MOCK_ALGORITHMS.length : index];
    }
    try {
      return await CompressionAlgorithmsService.compressionAlgorithmsControllerGetFeed(id, next ?? false) as Algorithm;
    } catch (err: any) {
      return rejectWithValue(err?.body?.message || err?.message || 'Ошибка загрузки ленты');
    }
  },
  { condition: (_, { getState }) => !(getState() as RootState).algorithms.feedRequestId }
);

export const toggleLikeThunk = createAsyncThunk(
  'algorithms/toggleLike',
  async ({ id, isLiked }: { id: number; isLiked: number }, { rejectWithValue }) => {
    try {
      await (CompressionAlgorithmsService as any).compressionAlgorithmsControllerSetLike(id, {
        is_liked: isLiked,
      });
      return { id, isLiked };
    } catch (err: any) {
      return rejectWithValue(err?.body?.message || err?.message || 'Ошибка переключения лайка');
    }
  }
);

export const deleteAlgorithmThunk = createAsyncThunk(
  'algorithms/delete',
  async (id: number, { rejectWithValue }) => {
    try {
      await CompressionAlgorithmsService.compressionAlgorithmsControllerDeleteService(id);
      return id;
    } catch (err: any) {
      return rejectWithValue(err?.body?.message || err?.message || 'Ошибка удаления');
    }
  }
);

export const algoSlice = createSlice({
  name: 'algorithms',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAlgorithmsThunk.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.catalogRequestId = action.meta.requestId;
        state.catalogRequestKey = catalogKey(action.meta.arg);
      })
      .addCase(fetchAlgorithmsThunk.fulfilled, (state, action) => {
        if (state.catalogRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.catalogRequestId = null;
        state.catalogRequestKey = null;
        state.items = action.payload.items;
        state.total = action.payload.total;
        state.queryMs = action.payload.query_ms;
      })
      .addCase(fetchAlgorithmsThunk.rejected, (state, action) => {
        if (state.catalogRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.catalogRequestId = null;
        state.catalogRequestKey = null;
        state.error = action.payload as string;
      })
      .addCase(fetchFeedThunk.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.feedRequestId = action.meta.requestId;
        if (!action.meta.arg.next) state.feedItem = null;
      })
      .addCase(fetchFeedThunk.fulfilled, (state, action) => {
        if (state.feedRequestId !== action.meta.requestId) return;
        state.feedRequestId = null;
        state.loading = false;
        state.feedItem = action.payload;
      })
      .addCase(fetchFeedThunk.rejected, (state, action) => {
        if (state.feedRequestId !== action.meta.requestId) return;
        state.feedRequestId = null;
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(toggleLikeThunk.fulfilled, (state, action) => {
        const { id, isLiked } = action.payload;
        if (state.feedItem && state.feedItem.algorithm_id === id) {
          state.feedItem.is_liked = isLiked;
          const currentCount = state.feedItem.likes_count || 0;
          state.feedItem.likes_count = isLiked === 1 ? currentCount + 1 : Math.max(0, currentCount - 1);
        }
      })
      .addCase(deleteAlgorithmThunk.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.algorithm_id !== action.payload);
      });
  },
});

export default algoSlice.reducer;
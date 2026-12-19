import { beforeEach, describe, expect, it } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { api, bare } from './api-client'
import { refreshStorage, useAuthStore } from '@/stores/auth'
import { mock, resetAuth } from '@/test/utils'

const bareMock = new MockAdapter(bare)

describe('api client token refresh', () => {
  beforeEach(() => { resetAuth(); bareMock.reset() })

  it('uses one refresh for simultaneous 401s, then retries each original request once', async () => {
    useAuthStore.setState({ accessToken: 'old', status: 'authenticated' })
    refreshStorage.set('r1')
    let refreshCalls = 0
    let protectedCalls = 0
    bareMock.onPost('/auth/refresh/').reply(async () => { refreshCalls++; await new Promise((r) => setTimeout(r, 20)); return [200, { access: 'new' }] })
    mock.onGet('/ping/').reply((cfg) => { protectedCalls++; return cfg.headers?.Authorization === 'Bearer new' ? [200, { ok: true }] : [401, { detail: 'expired' }] })

    const [a, b] = await Promise.all([api.get('/ping/'), api.get('/ping/')])

    expect(a.status).toBe(200)
    expect(b.status).toBe(200)
    expect(refreshCalls).toBe(1)
    expect(protectedCalls).toBe(4) // 2 rejected + 2 retried, never more
    expect(useAuthStore.getState().accessToken).toBe('new')
  })

  it('does not loop: a request that still returns 401 after refresh is rejected after one retry', async () => {
    useAuthStore.setState({ accessToken: 'old', status: 'authenticated' })
    refreshStorage.set('r1')
    let calls = 0
    bareMock.onPost('/auth/refresh/').reply(200, { access: 'new' })
    mock.onGet('/forbidden/').reply(() => { calls++; return [401, { detail: 'no' }] })
    await expect(api.get('/forbidden/')).rejects.toBeTruthy()
    expect(calls).toBe(2)
  })

  it('clears the session when refresh fails', async () => {
    useAuthStore.setState({ accessToken: 'old', status: 'authenticated' })
    refreshStorage.set('r1')
    bareMock.onPost('/auth/refresh/').reply(401, { detail: 'bad' })
    mock.onGet('/ping/').reply(401, { detail: 'expired' })
    await expect(api.get('/ping/')).rejects.toBeTruthy()
    expect(useAuthStore.getState().status).toBe('anonymous')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(refreshStorage.get()).toBeNull()
  })

  it('never tries to refresh for login failures', async () => {
    let refreshCalls = 0
    bareMock.onPost('/auth/refresh/').reply(() => { refreshCalls++; return [200, { access: 'x' }] })
    mock.onPost('/auth/login/').reply(401, { detail: 'bad credentials' })
    await expect(api.post('/auth/login/', {})).rejects.toBeTruthy()
    expect(refreshCalls).toBe(0)
  })
})

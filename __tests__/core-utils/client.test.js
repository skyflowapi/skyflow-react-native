/*
    Copyright (c) 2022 Skyflow, Inc.
*/
import Client from '../../src/core-utils/client';
import SKYFLOW_ERROR_CODE from '../../src/utils/skyflow-error-code';
import logs from '../../src/utils/logs';

describe('test Client request', () => {
  const originalXHR = global.XMLHttpRequest;
  let xhr;

  beforeEach(() => {
    xhr = {
      open: jest.fn(),
      send: jest.fn(),
      setRequestHeader: jest.fn(),
      getAllResponseHeaders: jest.fn(),
    };
    global.XMLHttpRequest = jest.fn(() => xhr);
  });

  afterEach(() => {
    global.XMLHttpRequest = originalXHR;
  });

  const sendRequest = () =>
    new Client().request({
      requestMethod: 'POST',
      url: 'https://url.com',
      headers: { 'content-type': 'application/json' },
      body: { key: 'value' },
    });

  const respond = (status, response, headers) => {
    xhr.status = status;
    xhr.response = response;
    xhr.getAllResponseHeaders.mockReturnValue(headers);
    xhr.onload();
  };

  const JSON_HEADERS =
    'content-type: application/json\r\nx-request-id: req-1\r\n';

  it('rejects when a success response has malformed JSON', async () => {
    const request = sendRequest();
    respond(200, '{"card": "4111', JSON_HEADERS);
    await expect(request).rejects.toMatchObject({
      error: {
        code: 500,
        description: `${logs.errorLogs.INVALID_JSON_RESPONSE} - requestId: req-1`,
      },
    });
  });

  it('omits the request id when a malformed response has none', async () => {
    const request = sendRequest();
    respond(200, '', 'content-type: application/json');
    await expect(request).rejects.toMatchObject({
      error: SKYFLOW_ERROR_CODE.INVALID_JSON_RESPONSE,
    });
  });

  it.each([
    [JSON_HEADERS, `${logs.errorLogs.ERROR_OCCURRED} - requestId: req-1`],
    ['content-type: application/json', logs.errorLogs.ERROR_OCCURRED],
  ])(
    'keeps the status and hides the body when an error response has malformed JSON',
    async (headers, description) => {
      const request = sendRequest();
      respond(502, '<html>secret</html>', headers);
      await expect(request).rejects.toMatchObject({
        error: { code: 502, description },
      });
    }
  );

  it('rejects with the server message for a valid JSON error', async () => {
    const request = sendRequest();
    respond(400, '{"error":{"message":"bad request"}}', JSON_HEADERS);
    await expect(request).rejects.toMatchObject({
      error: { code: 400, description: 'bad request - requestId: req-1' },
    });
  });

  it('resolves parsed JSON and plain text responses', async () => {
    const jsonRequest = sendRequest();
    respond(200, '{"records":[]}', JSON_HEADERS);
    await expect(jsonRequest).resolves.toEqual({ records: [] });

    const textRequest = sendRequest();
    respond(200, 'ok', 'content-type: text/plain');
    await expect(textRequest).resolves.toBe('ok');
  });

  it('rejects on a network error', async () => {
    const request = sendRequest();
    xhr.onerror();
    await expect(request).rejects.toMatchObject({
      error: SKYFLOW_ERROR_CODE.NETWORK_ERROR,
    });
  });
});

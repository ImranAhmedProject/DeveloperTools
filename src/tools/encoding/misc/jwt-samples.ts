/**
 * Sample tokens for the JWT Decoder. They were made for this tool; the keys that signed the RS256 and ES256 tokens were thrown
 * away after signing, and the HS256 secret is shown in the open on purpose. Nothing here is a real credential.
 */
export interface JwtSample {
  id: 'hs256' | 'rs256' | 'es256' | 'expired' | 'none';
  token: string;
  /** What to put in the verification box, if the sample has a key. */
  key?: string;
  /** For HS256: how the secret is written. */
  secretEncoding?: 'utf8' | 'base64url';
}

export const SAMPLE_HS256: JwtSample = {
  id: 'hs256',
  token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMDAxIiwibmFtZSI6IlNhbXBsZSBVc2VyIiwicm9sZSI6ImVkaXRvciIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjo0MTAyNDQ0ODAwfQ.gw00L-N0IBQ6KscE2eOVVByjW1kB2IdPUtI4IjjPmas',
  key: 'demo-secret-key-please-change-0123456789',
  secretEncoding: 'utf8'
};

export const SAMPLE_RS256: JwtSample = {
  id: 'rs256',
  token: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6ImRlbW8tcnNhLTEifQ.eyJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZS5jb20iLCJzdWIiOiJ1c2VyLTEwMDEiLCJhdWQiOiJkZW1vLWFwcCIsInNjb3BlIjoicmVhZDpwcm9maWxlIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjQxMDI0NDQ4MDB9.cxFgLJormKjVg9v7BoJxCNUz8vgRpheHpR_6yjgRhIOzLq-j9zLAG_uRzYJGA9yn-TRbk4N3SOSYoToL-Eo8mYP5aeY-GV5eKVSSQjSfCCLMITc4O7L-iKNg5UkRqoukXhjbjhEHY-qMPr34fi_L-zIH3f8trMBt1OxcxckqmAZDc8_HsahTf95oA-rOD78hkE3wOueGdLkiL0rcbfusGVWUECKNz8J7a_maD_Zjm6F8zKWzxh2p4cN5yDeEjT2wvvgfvwJSXqlfCEyaShzbGUVo2DbWwcJ3Hrec5jq9Fc6pxCDvllOo06HNItOf80gxPyeu0tMoa9cJZ1DEXs08ZA',
  key: `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAloOEfW21nDnCnD/1SsPF
UHJ/ji938XHUTV7wcw5qln3bVjGdwYyJQ/c/kOstGThwRj5+R83sxA8xaNOiypTx
ulM8JcGO7JiViw4uR3e4yJAcAYUuDgFjcyDfOWennoDKUa8jHnKVcZ1J/y9DMOdc
2tYBtRXbK9VcMPc0hXwaSku/TPMApe5v8c16hTP7z3qakRiaRsafG56hYEMfyLkN
ptvkxMTWC+Rt/tr2FXm95lIbUqdPlIEK4pIbmoDY1kBMsn30AEG352w7QI+FnTsA
XJMUydsPHAslQWiLjcg0yzvO733UJvBs+jy8z2pKUWkB05yCicN7hg0QgUJfV3PF
7QIDAQAB
-----END PUBLIC KEY-----`
};

export const SAMPLE_ES256: JwtSample = {
  id: 'es256',
  token: 'eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6ImRlbW8tZWMtMSJ9.eyJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZS5jb20iLCJzdWIiOiJ1c2VyLTEwMDIiLCJhdWQiOiJkZW1vLWFwcCIsImVtYWlsIjoic2FtcGxlQGV4YW1wbGUuY29tIiwiZW1haWxfdmVyaWZpZWQiOnRydWUsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjo0MTAyNDQ0ODAwfQ.ZdfZUFs5ieARjSO5KJ2BczIUwiN-DyQ-tB0hFjDFpbKdNFRCirBpc6B5xhk33C4erS1hrmUOQFOGpr3U9LCCqg',
  key: `-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEcs0iCQgt2LtzatOKnlVw5OwEbqJ+
JDJVO0fRdbF7FtK5lotGKsWUFdcI6GAlGaUqO5yuFVriAuqixxd6KT4EmQ==
-----END PUBLIC KEY-----`
};

/** The example in RFC 7515 appendix A.1: HS256, long expired. Its key is the one printed in the RFC. */
export const SAMPLE_EXPIRED: JwtSample = {
  id: 'expired',
  token: 'eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
  key: 'AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow',
  secretEncoding: 'base64url'
};

/** An unsecured token: it claims to be an admin and has no signature at all. */
export const SAMPLE_NONE: JwtSample = {
  id: 'none',
  token: 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJhZG1pbiJ9.'
};

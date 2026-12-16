import { jest } from '@jest/globals';

export const generarPreguntasEntrevistaMock = jest.fn();
export const analizarCVPotencialMock = jest.fn();

export class AiErrorMock extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'AiError';
    this.status = status;
  }
}

export const generarPreguntasEntrevista = generarPreguntasEntrevistaMock;
export const analizarCVPotencial = analizarCVPotencialMock;
export const AiError = AiErrorMock;
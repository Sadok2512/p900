import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { PolarisApiError } from '@/lib/polaris-api/client';
import StatusBar from './StatusBar';

afterEach(cleanup);

it('updates capture state and the actual ingestion counter on the same status bar',()=>{
  const props={version:'2.10.59',demo:false,t:(label:string)=>label};
  const {rerender}=render(<StatusBar {...props} pending/>);
  const footer=screen.getByRole('contentinfo',{name:'Barre d’état'});
  expect(footer).toHaveTextContent('CONNECTING');
  expect(footer).toHaveTextContent('—');

  rerender(<StatusBar {...props} pending={false} metrics={{capture_state:'CAPTURING',segments_ingested:999999}}/>);
  const counter=screen.getByText('999999');
  rerender(<StatusBar {...props} pending={false} metrics={{capture_state:'STOPPED',segments_ingested:1000000}}/>);
  expect(screen.getByText('1000000')).toBe(counter);
  expect(footer).toHaveTextContent('STOPPED');

  rerender(<StatusBar {...props} pending={false} metrics={{segments_ingested:1000000}} error={new PolarisApiError('NETWORK_ERROR','Network error',0)}/>);
  expect(screen.getByRole('contentinfo',{name:'Barre d’état'})).toBe(footer);
  expect(footer).toHaveTextContent('DISCONNECTED');
  expect(footer).toHaveTextContent('1000000');
  expect(footer).toHaveTextContent('POLARIS 2.10.59');
});

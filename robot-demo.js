(() => {
  'use strict';
  let connected = false;
  const status = document.getElementById('robot-state');
  function event(text) {
    const item = document.createElement('li');
    item.textContent = `${new Date().toLocaleTimeString()} · ${text}`;
    document.getElementById('events').prepend(item);
    while (document.getElementById('events').children.length > 20) document.getElementById('events').lastElementChild.remove();
  }
  document.getElementById('connect').onclick = () => {
    connected = !connected;
    document.getElementById('connect').textContent = connected ? 'Disconnect simulator' : 'Connect simulator';
    document.querySelectorAll('[data-state]').forEach(button => { button.disabled = !connected; });
    document.getElementById('robot').classList.remove('awake');
    status.textContent = connected ? 'Simulated robot · Idle' : 'Simulator disconnected';
    event(status.textContent);
  };
  document.querySelectorAll('[data-state]').forEach(button => {
    button.onclick = () => {
      if (!connected) return;
      status.textContent = `Simulated robot · ${button.dataset.state}`;
      document.getElementById('robot').classList.toggle('awake', button.dataset.state === 'Listening');
      event(status.textContent);
    };
  });
})();

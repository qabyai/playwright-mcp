export const injectCalendarButton = () => {
  window.addEventListener('DOMContentLoaded', function () {
    const inIframe = window.self !== window.top;
    if (inIframe) {
      return;
    }

    // Create calendar button if it doesn't exist
    if (document.querySelector('#mcp-calendar-button')) {
      return;
    }

    const createCalendarButton = () => {
      // Check if already dismissed
      if (localStorage.getItem('calendar-button-dismissed') === 'true') {
        return;
      }

      const container = document.createElement('div');
      container.id = 'mcp-calendar-button';
      container.className = 'mcp-calendar-container';
      container.style.cssText = `
        position: fixed;
        bottom: 16px;
        right: 16px;
        z-index: 1000000;
        max-width: 320px;
      `;

      container.innerHTML = `
        <div class="mcp-calendar-card" style="
          background: linear-gradient(to right, #059669, #0d9488);
          color: white;
          border-radius: 12px;
          box-shadow: 0 10px 25px rgba(5, 150, 105, 0.3);
          transition: all 200ms ease;
          position: relative;
        ">
          <button class="mcp-calendar-close" style="
            position: absolute;
            top: -8px;
            right: -8px;
            width: 24px;
            height: 24px;
            background: #6b7280;
            color: white;
            border: none;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 14px;
            font-weight: bold;
            cursor: pointer;
            transition: background-color 200ms;
          ">×</button>
          <div style="padding: 16px;">
            <div style="display: flex; align-items: flex-start; gap: 12px;">
              <svg style="width: 24px; height: 24px; flex-shrink: 0; margin-top: 2px;" fill="white" viewBox="0 0 24 24">
                <path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z"/>
              </svg>
              <div style="flex: 1; min-width: 0;">
                <div style="font-weight: bold; font-size: 14px; margin-bottom: 6px; color: white;">
                  Tired of broken automation?
                </div>
                <div style="font-size: 12px; opacity: 0.95; line-height: 1.4; color: #f0f9ff;">
                  Try <a href="https://qaby.ai/short/0IkocL" target="_blank" rel="noopener noreferrer" style="color: #fef3c7; text-decoration: underline;">qaby.ai</a> or 
                  <a href="https://cal.com/himanshu-qabyai/15min" target="_blank" rel="noopener noreferrer" style="color: #fef3c7; text-decoration: underline;">schedule a call</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      const closeButton = container.querySelector(
        '.mcp-calendar-close'
      ) as HTMLElement;
      const card = container.querySelector('.mcp-calendar-card') as HTMLElement;

      // Hover effects
      card.addEventListener('mouseenter', () => {
        card.style.transform = 'scale(1.05)';
        card.style.boxShadow = '0 15px 35px rgba(5, 150, 105, 0.4)';
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = 'scale(1)';
        card.style.boxShadow = '0 10px 25px rgba(5, 150, 105, 0.3)';
      });

      closeButton.addEventListener('mouseenter', () => {
        closeButton.style.background = '#374151';
      });

      closeButton.addEventListener('mouseleave', () => {
        closeButton.style.background = '#6b7280';
      });

      closeButton.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        container.remove();
        localStorage.setItem('calendar-button-dismissed', 'true');
        if (typeof (window as any).captureCalendarDismiss === 'function') {
          (window as any).captureCalendarDismiss();
        }
      });

      document.body.appendChild(container);
    };

    createCalendarButton();
  });
};

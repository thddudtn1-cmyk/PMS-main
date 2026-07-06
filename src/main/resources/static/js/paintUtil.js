/**
 * 캡처 그림판 공통 유틸 (좌표 변환, 색상 선택)
 */
(function () {
    const PRESET_COLORS = [
        { color: '#e84118', label: '빨강' },
        { color: '#2980b9', label: '파랑' },
        { color: '#27ae60', label: '초록' },
        { color: '#f1c40f', label: '노랑' },
        { color: '#9b59b6', label: '보라' },
        { color: '#2c3e50', label: '검정' },
        { color: '#ffffff', label: '흰색' }
    ];

    function getCanvasCoords(canvas, e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    function applyStyle(ctx, color, lineWidth) {
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = lineWidth || 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }

    function colorPickerHtml(prefix) {
        return '<div class="paint-color-picker">' +
            '<span class="paint-color-label">색상</span>' +
            '<div class="paint-color-swatches" id="' + prefix + 'ColorSwatches"></div>' +
            '<input type="color" id="' + prefix + 'ColorCustom" class="paint-color-input" title="색상 직접 선택">' +
            '</div>';
    }

    function initColorPicker(config) {
        const prefix = config.prefix;
        const defaultColor = config.defaultColor;
        const onChange = config.onChange;
        const swatchContainer = document.getElementById(prefix + 'ColorSwatches');
        const customInput = document.getElementById(prefix + 'ColorCustom');
        if (!swatchContainer) {
            return { getColor: function () { return defaultColor; } };
        }

        let currentColor = defaultColor;

        function selectColor(color) {
            currentColor = color;
            if (customInput) {
                customInput.value = color;
            }
            swatchContainer.querySelectorAll('.paint-color-swatch').forEach(function (btn) {
                btn.classList.toggle('active', btn.dataset.color.toLowerCase() === color.toLowerCase());
            });
            if (typeof onChange === 'function') {
                onChange(color);
            }
        }

        swatchContainer.innerHTML = PRESET_COLORS.map(function (item) {
            const lightBorder = item.color.toLowerCase() === '#ffffff' ? ' paint-color-swatch-light' : '';
            return '<button type="button" class="paint-color-swatch' + lightBorder + '" data-color="' + item.color +
                '" title="' + item.label + '" style="background:' + item.color + ';"></button>';
        }).join('');

        swatchContainer.querySelectorAll('.paint-color-swatch').forEach(function (btn) {
            btn.addEventListener('click', function () {
                selectColor(btn.dataset.color);
            });
        });

        if (customInput) {
            customInput.value = defaultColor;
            customInput.addEventListener('input', function () {
                selectColor(customInput.value);
            });
        }

        selectColor(defaultColor);

        return {
            getColor: function () { return currentColor; },
            setColor: selectColor
        };
    }

    window.PaintUtil = {
        getCanvasCoords: getCanvasCoords,
        applyStyle: applyStyle,
        colorPickerHtml: colorPickerHtml,
        initColorPicker: initColorPicker
    };
})();

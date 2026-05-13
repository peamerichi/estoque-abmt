const Camera = {
    stream: null,
    fotos: [],
    maxFotos: 4,

    abrir() {
        if (this.fotos.length >= this.maxFotos) {
            App.toast('Máximo de 4 fotos atingido', 'error');
            return;
        }
        const modal = document.getElementById('camera-modal');
        const video = document.getElementById('camera-video');
        modal.style.display = 'flex';

        navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
        }).then(stream => {
            this.stream = stream;
            video.srcObject = stream;
        }).catch(() => {
            App.toast('Não foi possível acessar a câmera', 'error');
            this.fechar();
        });
    },

    fechar() {
        const modal = document.getElementById('camera-modal');
        const video = document.getElementById('camera-video');
        modal.style.display = 'none';
        if (this.stream) {
            this.stream.getTracks().forEach(t => t.stop());
            this.stream = null;
        }
        video.srcObject = null;
    },

    capturar() {
        const video = document.getElementById('camera-video');
        const canvas = document.getElementById('camera-canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);

        canvas.toBlob(blob => {
            this.fechar();
            this.uploadFoto(blob);
        }, 'image/jpeg', 0.85);
    },

    async uploadFoto(blob) {
        const formData = new FormData();
        formData.append('foto', blob, 'foto.jpg');

        try {
            const res = await fetch('/api/upload-foto', { method: 'POST', body: formData });
            const data = await res.json();
            if (res.ok) {
                this.fotos.push(data.path);
                this.renderPreviews();
                App.toast('Foto capturada!', 'success');
            } else {
                App.toast(data.error || 'Erro ao enviar foto', 'error');
            }
        } catch {
            App.toast('Erro de conexão ao enviar foto', 'error');
        }
    },

    renderPreviews() {
        const container = document.getElementById('fotos-preview');
        container.innerHTML = '';
        this.fotos.forEach((path, i) => {
            const div = document.createElement('div');
            div.className = 'foto-container';
            div.innerHTML = `
                <img src="${path}" class="foto-thumb" alt="Foto ${i + 1}">
                <button type="button" class="foto-remove" onclick="Camera.removerFoto(${i})">×</button>
            `;
            container.appendChild(div);
        });
    },

    removerFoto(index) {
        this.fotos.splice(index, 1);
        this.renderPreviews();
    },

    reset() {
        this.fotos = [];
        this.renderPreviews();
    }
};

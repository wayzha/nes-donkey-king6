#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <fcntl.h>
#include <mgba/core/core.h>
#include <mgba/core/config.h>
#include <mgba/gba/core.h>
#include <mgba/gba/interface.h>
#include <mgba/internal/arm/arm.h>
#include <mgba/internal/gba/gba.h>
#include <mgba-util/vfs.h>

int main(int argc, char *argv[]) {
    if (argc < 4) {
        fprintf(stderr, "Usage: %s <rom> <frames> <outdir>\n", argv[0]);
        return 1;
    }
    struct mCore *core = GBACoreCreate();
    core->init(core);
    mCoreConfigInit(&core->config, "capture");
    mCoreConfigSetDefaultValue(&core->config, "useBios", "0");
    mCoreConfigSetDefaultValue(&core->config, "skipBios", "1");
    mCoreConfigSetDefaultValue(&core->config, "logLevel", "0");
    struct VFile *rom = VFileOpen(argv[1], O_RDONLY);
    core->loadROM(core, rom);
    unsigned w, h;
    core->desiredVideoDimensions(core, &w, &h);
    uint32_t *vb = calloc(w * h, sizeof(uint32_t));
    core->setVideoBuffer(core, (color_t *)vb, w);
    core->reset(core);
    char p[1024];
    snprintf(p, sizeof(p), "%s/framebuffer.bin", argv[3]);
    FILE *fb = fopen(p, "wb");
    int fc = atoi(argv[2]);
    for (int f = 0; f < fc; f++) {
        uint32_t keys = 0;
        /* Press Start at frames 100-130, 200-230, 300-330 */
        if ((f >= 100 && f <= 130) || (f >= 200 && f <= 230) || (f >= 300 && f <= 330))
            keys |= (1 << 3);
        core->setKeys(core, keys);
        core->runFrame(core);
        fwrite(vb, sizeof(uint32_t), w * h, fb);
        if ((f+1) % 100 == 0) fprintf(stderr, "Frame %d/%d\n", f+1, fc);
    }
    fclose(fb);
    free(vb);
    core->deinit(core);
    return 0;
}

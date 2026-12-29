# Runs a command in folder $1, which may be inside a workspace: `sandboxed $work/app/web vein build`.
# It sees $work, the toolchain and system files, and has no network, session or home. Needs `work`.
sandboxed() {
    local toolchain
    toolchain="$(dirname "$(readlink -f "$(command -v blood)")")"
    bwrap --unshare-all --die-with-parent --new-session --clearenv \
        --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64 \
        --ro-bind /etc/ld.so.cache /etc/ld.so.cache --ro-bind-try /etc/alternatives /etc/alternatives \
        --proc /proc --dev /dev --tmpfs /tmp --ro-bind "$toolchain" /toolchain --bind "$work" "$work" --ro-bind "$work/tools" "$work/tools" \
        --setenv HOME "$work/home" --setenv PATH "$work/tools:/toolchain:/usr/bin" --setenv LANG C.UTF-8 --setenv BLOOD_TOOLCHAIN local \
        --setenv BLOOD_JOBS "${BLOOD_JOBS:-4}" --setenv BLOOD_THREADS "${BLOOD_THREADS:-4}" --chdir "$1" "${@:2}"
}

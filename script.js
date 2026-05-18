// 状态管理器
const state = {
    initialized: false, // 是否已经执行过 git init
    files: {
        working: [],
        staging: [],
        local: [],
        remote: []
    },
    fileCounter: 1,
    remoteFileName: "team_update.js" // 模拟其他人提交的文件，用于pull演示
};

// 打印日志到终端
function log(msg, type = "normal") {
    const terminal = document.getElementById("terminal-log");
    const div = document.createElement("div");
    div.className = `log-line ${type}`;
    div.innerText = msg;
    terminal.appendChild(div);
    // 自动滚动到底部
    terminal.scrollTop = terminal.scrollHeight;
}

// 更新文件数量显示
function updateCounts() {
    ['working', 'staging', 'local', 'remote'].forEach(zone => {
        const container = document.getElementById(`container-${zone}`);
        const count = container.querySelectorAll('.file-item').length;
        document.getElementById(`count-${zone}`).innerText = count;
    });
}

/**
 * 核心动画函数的 Promise 版本
 */
function animateFlightAsync(sourceZone, targetZone, fileName) {
    return new Promise(resolve => {
        animateFlight(sourceZone, targetZone, fileName, resolve);
    });
}

// 按钮状态控制 - 根据Git原理严格控制可用状态
function updateButtons() {
    document.getElementById("btn-init").disabled = state.initialized;
    
    // 只有初始化后才能新建文件
    document.getElementById("btn-create").disabled = !state.initialized;
    
    // 工作区有文件才能 add
    document.getElementById("btn-add").disabled = !state.initialized || state.files.working.length === 0;
    
    // 暂存区有文件才能 commit
    document.getElementById("btn-commit").disabled = !state.initialized || state.files.staging.length === 0;
    
    // 本地仓库有文件才能 push
    document.getElementById("btn-push").disabled = !state.initialized || state.files.local.length === 0;
    
    // 远程有不在本地的文件才能 pull (为了演示，初始化后只要远程有文件就可以拉取)
    document.getElementById("btn-pull").disabled = !state.initialized;
}

// 将文件元素实际渲染到对应的框内
function renderFileInZone(zoneName, fileName) {
    const container = document.getElementById(`container-${zoneName}`);
    // 检查是否已经存在
    let fileEl = document.getElementById(`file-${zoneName}-${fileName}`);
    if (!fileEl) {
        fileEl = document.createElement("div");
        fileEl.className = "file-item";
        fileEl.id = `file-${zoneName}-${fileName}`;
        fileEl.innerText = fileName;
        container.appendChild(fileEl);
    }
}

// 移除区域内的文件DOM
function removeFileFromZone(zoneName, fileName) {
    const el = document.getElementById(`file-${zoneName}-${fileName}`);
    if (el) el.remove();
}

// 高亮连接线箭头
function highlightArrow(arrowId, duration = 800) {
    const arrow = document.getElementById(arrowId);
    if (arrow) {
        arrow.classList.add('highlight');
        setTimeout(() => arrow.classList.remove('highlight'), duration);
    }
}

/**
 * 核心动画函数：计算坐标差并执行飞行效果
 */
function animateFlight(sourceZone, targetZone, fileName, callback) {
    const sourceEl = document.getElementById(`file-${sourceZone}-${fileName}`) || document.getElementById(`zone-${sourceZone}`);
    const targetEl = document.getElementById(`container-${targetZone}`);
    
    if (!sourceEl || !targetEl) {
        if(callback) callback();
        return;
    }

    // 获取起始和目标元素的视口坐标
    const startRect = sourceEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    
    // 创建飞行元素
    const flier = document.createElement("div");
    flier.className = "flying-file";
    flier.innerText = fileName;
    
    // 初始位置设定 (如果在区域内，从文件位置起飞，否则从区域中间起飞)
    const isFile = sourceEl.classList.contains('file-item');
    const startX = isFile ? startRect.left : startRect.left + startRect.width / 2 - 60;
    const startY = isFile ? startRect.top : startRect.top + 50;
    
    flier.style.left = `${startX}px`;
    flier.style.top = `${startY}px`;
    
    document.getElementById("fly-layer").appendChild(flier);
    
    // 强制回流以确保动画生效
    flier.getBoundingClientRect();
    
    // 计算目标位置，简单的堆叠计算
    const childrenCount = targetEl.children.length;
    // 假设每个文件卡片高度约42px，间距10px
    const endX = targetRect.left + (targetRect.width / 2) - 60; 
    const endY = targetRect.top + 10 + (childrenCount * 52); 

    // 执行动画位移
    flier.style.transform = `translate(${endX - startX}px, ${endY - startY}px)`;
    
    // 监听动画结束
    flier.addEventListener('transitionend', () => {
        flier.remove();
        if(callback) callback();
    }, { once: true });
}

// 核心命令执行路由
function executeGit(command) {
    // 防止重复点击导致逻辑错乱，临时禁用所有按钮
    document.querySelectorAll('button').forEach(b => b.disabled = true);

    switch (command) {
        case 'init':
            log("git init", "cmd");
            log("Initialized empty Git repository in .git/", "success");
            log("原理说明: Git 在当前工作目录下创建了隐藏的 .git 文件夹，这标志着本地仓库(Local Repo)和暂存区(Staging Area)已被初始化并开始接管版本控制。", "info");
            
            // 激活所有区域，点亮连接线
            document.querySelectorAll(".zone").forEach(el => el.classList.add("active"));
            document.querySelectorAll(".connector").forEach(el => el.classList.add("active"));
            state.initialized = true;
            
            updateCounts();
            updateButtons();
            break;

        case 'create':
            // 这是模拟用户行为，不是 Git 命令
            const newFileName = `app_v${state.fileCounter}.js`;
            state.fileCounter++;
            log(`> 开发人员在工作区创建/修改了文件: ${newFileName}`, "action");
            
            state.files.working.push(newFileName);
            renderFileInZone('working', newFileName);
            updateCounts();
            updateButtons();
            break;

        case 'add':
            log("git add .", "cmd");
            if(state.files.working.length > 0) {
                const filesToAdd = [...state.files.working];
                highlightArrow('arrow-add');
                
                // 同时开始所有动画
                const animations = filesToAdd.map(fileName => animateFlightAsync('working', 'staging', fileName));
                
                Promise.all(animations).then(() => {
                    filesToAdd.forEach(fileToMove => {
                        removeFileFromZone('working', fileToMove);
                        state.files.working = state.files.working.filter(f => f !== fileToMove);
                        
                        state.files.staging.push(fileToMove);
                        renderFileInZone('staging', fileToMove);
                    });
                    
                    log(`[状态] ${filesToAdd.length} 个文件已被追踪并添加到暂存区(Index)`, "success");
                    updateCounts();
                    updateButtons();
                });
            } else {
                updateButtons();
            }
            break;

        case 'commit':
            if(state.files.staging.length > 0) {
                const filesToCommit = [...state.files.staging];
                log(`git commit -m "feat: add ${filesToCommit.length} files"`, "cmd");
                highlightArrow('arrow-commit');

                const animations = filesToCommit.map(fileName => animateFlightAsync('staging', 'local', fileName));

                Promise.all(animations).then(() => {
                    filesToCommit.forEach(fileToCommit => {
                        removeFileFromZone('staging', fileToCommit);
                        state.files.staging = state.files.staging.filter(f => f !== fileToCommit);
                        
                        state.files.local.push(fileToCommit);
                        renderFileInZone('local', fileToCommit);
                    });
                    
                    log(`[状态] 暂存区的 ${filesToCommit.length} 个文件已提交，生成不可变的快照，永久保存在本地仓库`, "success");
                    updateCounts();
                    updateButtons();
                });
            } else {
                updateButtons();
            }
            break;

        case 'push':
            if(state.files.local.length > 0) {
                log("git push origin main", "cmd");
                const filesToPush = [...state.files.local];
                highlightArrow('arrow-push');

                // 注意：push 不会删除本地仓库的文件，它是镜像同步到远端
                const animations = filesToPush.map(fileName => animateFlightAsync('local', 'remote', fileName));

                Promise.all(animations).then(() => {
                    filesToPush.forEach(fileToPush => {
                        if (!state.files.remote.includes(fileToPush)) {
                            state.files.remote.push(fileToPush);
                            renderFileInZone('remote', fileToPush);
                        }
                    });
                    
                    log(`[状态] 本地仓库的 ${filesToPush.length} 个文件已成功同步到远程仓库，团队成员可见`, "success");
                    updateCounts();
                    updateButtons();

                    // 模拟其他人推送了代码，为 pull 做准备
                    if (!state.files.remote.includes(state.remoteFileName)) {
                        setTimeout(() => {
                            log(`[远端事件] 队友向远程仓库推送了新提交包含文件: ${state.remoteFileName}`, "info");
                            state.files.remote.push(state.remoteFileName);
                            renderFileInZone('remote', state.remoteFileName);
                            updateCounts();
                        }, 1800);
                    }
                });
            } else {
                updateButtons();
            }
            break;

        case 'pull':
            log("git pull origin main", "cmd");
            const filesToPull = state.files.remote.filter(f => !state.files.local.includes(f));
            
            if (filesToPull.length === 0) {
                log("Already up to date. (远端没有新的更新)", "success");
                updateButtons();
                return;
            }

            highlightArrow('arrow-pull', 1500);
            
            // git pull = git fetch + git merge
            log(`[底层流转] 正在执行 git fetch (Remote -> Local)...`, "action");
            
            const fetchAnimations = filesToPull.map(fileName => animateFlightAsync('remote', 'local', fileName));
            
            Promise.all(fetchAnimations).then(() => {
                filesToPull.forEach(pullFile => {
                    state.files.local.push(pullFile);
                    renderFileInZone('local', pullFile);
                });
                updateCounts();
                
                log(`[底层流转] 正在执行 git merge (Local -> Working)...`, "action");
                setTimeout(() => {
                    const mergeAnimations = filesToPull.map(fileName => animateFlightAsync('local', 'working', fileName));
                    
                    Promise.all(mergeAnimations).then(() => {
                        filesToPull.forEach(pullFile => {
                            state.files.working.push(pullFile);
                            renderFileInZone('working', pullFile);
                        });
                        log(`[状态] 远端代码已成功拉取并合并到当前工作区`, "success");
                        updateCounts();
                        updateButtons();
                    });
                }, 800);
            });
            break;
    }
}